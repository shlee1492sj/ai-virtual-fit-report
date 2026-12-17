/* =========================================================
   AI Virtual Fit — scenes.js
   Scene-specific behaviour: demo video scenes (.vscene), fitting gallery,
   recent-fitting carousel, cost simulator.
   ========================================================= */
(function () {
  'use strict';
  const AVF = window.AVF;
  // asset resolver: in the single-file build (dist) AVF_ASSET maps a path to an embedded blob URL
  const A = p => (window.AVF_ASSET ? window.AVF_ASSET(p) : p);
  const IMG = f => A(`assets/images/fitting/${f}.png`);

  /* ---------------------------------------------------------
     Real fitting results (file → product combination)
     Source: C:\Dev\Ai_Virtual_Fit\logs  "Fitting created id=..."
     Item names: as shown in the program's 최근가상착장 cards
     (demo video 2026-12-14 / PPT screenshot 2026-12-07)
     --------------------------------------------------------- */
  const FITS = [
    { f: '20261210_65ba9616', g: '여', pc: 3, st: '포멀 · 코트 레이어드', date: '2026-12-10 16:02', fav: false,
      inner: '홀가먼트캐시미어 반넥니트', outer: '라이너 핸드메이드 코트', bottom: '컨템포러리 H라인 스커트' },
    { f: '20261209_aaf4af87', g: '여', pc: 3, st: '포멀', date: '2026-12-09 15:46', fav: false,
      inner: '홀가먼트 캐시미어가…', outer: '멀티 컬러 트위드 자켓', bottom: '프리미엄 와이드팬츠' },
    { f: '20261209_515ee96c', g: '남', pc: 3, st: '스마트', date: '2026-12-09 15:35', fav: false,
      inner: '니트 텍스처드 티셔츠', outer: '울스킨 자켓', bottom: 'B 나일론 셋업팬츠' },
    { f: '20261209_f85b667e', g: '남', pc: 3, st: '캐주얼', date: '2026-12-09 14:07', fav: false,
      inner: '캐시100 라운드 니트', outer: '라이너착탈 변형자켓', bottom: '사계절 연청 데님' },
    { f: '20261209_27ec34c7', g: '여', pc: 3, st: '포멀 · 트위드', date: '2026-12-09 13:52', fav: false,
      inner: '캐시미어 하이넥 풀오버', outer: '수술라운드트위드재킷', bottom: '컨템포러리 H라인 스커트' },
    { f: '20261207_f98d3092', g: '여', pc: 2, st: '캐주얼', date: '2026-12-07 14:52', fav: true,
      inner: '멀티 스트라이프 가디건', outer: '-', bottom: '빽기모 부츠컷 데님 팬츠' },
    { f: '20261207_5d6f967a', g: '여', pc: 3, st: '트위드 · 스커트', date: '2026-12-07 14:12', fav: true,
      inner: '캐시미어 반넥 풀오버', outer: '블렌드 트위드자켓', bottom: '언밸런스 플레어 스커트' },
    { f: '20261207_06f49028', g: '여', pc: 3, st: '모노톤', date: '2026-12-07 14:08', fav: false,
      inner: '배색포인트라운드긴팔…', outer: '더블 버튼 캐주얼 자켓', bottom: '본딩 부츠컷 데님 팬츠' },
    { f: '20261207_492f84f9', g: '남', pc: 3, st: '스마트 캐주얼', date: '2026-12-07 14:05', fav: true,
      inner: '린넨 혼방 폴로 니트', outer: '초경량 타소재 자켓', bottom: '면혼방 워싱 팬츠' },
    { f: '20261207_5519b1aa', g: '여', pc: 3, st: '캐주얼', date: '2026-12-07 13:58', fav: false,
      inner: '플라워 원포인트 티셔츠', outer: '트위드 블루종 점퍼', bottom: '언발 포켓 버뮤다 팬츠' },
    { f: '20261207_bf61da0c', g: '남', pc: 3, st: '포멀', date: '2026-12-07 13:57', fav: false,
      inner: '컴포트슬림핏 드레스…', outer: '미니멀 조직 셔닐 자켓', bottom: 'B 셋업팬츠' }
  ];

  /* ---------------------------------------------------------
     DEMO VIDEO SCENES  (.vscene) — edited demo videos 00~07
     .vs-frame > video[data-src]          single video
     .vs-tabs > button[data-src][data-note]  video selector (1~n keys)
     .vs-tabs > button[data-t]             chapter jump inside one video (1~n keys)
     .vs-ctrl  play/pause · restart · seek · time · note · fullscreen
     Enter: autoplay from 0 · Leave: stop · End: last frame kept, no auto-advance
     --------------------------------------------------------- */
  const fmt = t => { t = Math.max(0, Math.round(t || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  function setupDeck(sc) {
    const frame = sc.querySelector('.vs-frame');
    const v = frame.querySelector('video');
    const ctrl = sc.querySelector('.vs-ctrl');
    const playB = ctrl.querySelector('[data-act="toggle"]');
    const timeEl = ctrl.querySelector('.vc-time');
    const seek = ctrl.querySelector('.vc-seek');
    const fill = seek.querySelector('.vc-fill'), knob = seek.querySelector('.vc-knob');
    const noteEl = ctrl.querySelector('.vc-note');
    const tabs = Array.from(sc.querySelectorAll('.vs-tabs button[data-src]'));
    const chaps = Array.from(sc.querySelectorAll('.vs-tabs button[data-t]'));
    const baseNote = noteEl.innerHTML;
    let timer = null, cur = 0;
    // End cue: shown only while the frame has .ended (no auto-advance). Click → next scene.
    const cue = document.createElement('div');
    cue.className = 'vs-endcue';
    cue.innerHTML = '<div class="vs-next">다음페이지에서 계속됩니다<i>→</i></div>';
    frame.appendChild(cue);
    cue.querySelector('.vs-next').addEventListener('click', e => { e.stopPropagation(); AVF.next(); });
    cue.addEventListener('dblclick', e => e.stopPropagation());

    function load(path) {
      if (v.dataset.cur === path) return;
      v.dataset.cur = path;
      v.src = A(path);
      v.load();
    }
    function at0() { try { v.currentTime = 0; } catch (e) {} }
    function play() { frame.classList.remove('ended'); v.play().catch(() => {}); }
    function select(i, autoplay) {
      if (!tabs.length) return;
      cur = Math.max(0, Math.min(tabs.length - 1, i));
      tabs.forEach((b, k) => b.classList.toggle('on', k === cur));
      noteEl.innerHTML = tabs[cur].dataset.note || baseNote;
      v.pause(); frame.classList.remove('ended');
      load(tabs[cur].dataset.src); at0(); draw();
      if (autoplay) play();
    }
    function jump(t) { frame.classList.remove('ended'); try { v.currentTime = t; } catch (e) {} play(); }
    function draw() {
      const ended = frame.classList.contains('ended');
      const d = v.duration || 0, t = ended ? d : (v.currentTime || 0), r = d ? Math.min(1, t / d) : 0;
      fill.style.width = (r * 100) + '%'; knob.style.left = (r * 100) + '%';
      timeEl.textContent = `${fmt(t)} / ${fmt(d)}`;
      playB.textContent = ended ? '↺ 다시 보기' : (v.paused ? '▶ 재생' : '❚❚ 일시정지');
      if (chaps.length) {
        let on = -1; chaps.forEach((b, k) => { if (t >= parseFloat(b.dataset.t) - 0.05) on = k; });
        chaps.forEach((b, k) => b.classList.toggle('on', k === on));
      }
    }
    function marks() {
      seek.querySelectorAll('.vc-mark').forEach(m => m.remove());
      if (!chaps.length || !v.duration) return;
      chaps.forEach(b => {
        const t = parseFloat(b.dataset.t); if (t <= 0) return;
        const m = document.createElement('span'); m.className = 'vc-mark';
        m.style.left = (t / v.duration * 100) + '%'; seek.appendChild(m);
      });
    }
    function toggle() {
      if (frame.classList.contains('ended')) { at0(); play(); }
      else if (v.paused) play(); else v.pause();
    }
    function fullscreen() {
      if (document.fullscreenElement === frame) document.exitFullscreen().catch(() => {});
      else frame.requestFullscreen().catch(() => {});
    }
    ['play', 'pause', 'timeupdate', 'seeked', 'loadedmetadata', 'durationchange'].forEach(ev => v.addEventListener(ev, draw));
    v.addEventListener('loadedmetadata', marks);
    v.addEventListener('play', () => {   // e.g. P key after the end → replay from the start
      if (frame.classList.contains('ended')) { frame.classList.remove('ended'); at0(); }
    });
    // End: no auto-advance. The edited videos close with a 0.8 s fade to black, so rest on the
    // last frame *before* the fade (the final hold frame) instead of a black screen.
    const TAIL = 0.85;
    v.addEventListener('ended', () => {
      frame.classList.add('ended');
      try { v.currentTime = Math.max(0, v.duration - TAIL); } catch (e) {}
      draw();
    });
    playB.addEventListener('click', toggle);
    ctrl.querySelector('[data-act="restart"]').addEventListener('click', () => { at0(); play(); });
    ctrl.querySelector('[data-act="fs"]').addEventListener('click', fullscreen);
    frame.addEventListener('click', toggle);
    frame.addEventListener('dblclick', e => { e.preventDefault(); fullscreen(); });  // the two clicks before it cancel out
    let dragging = false;
    const seekTo = e => {
      const r = seek.getBoundingClientRect(); if (!v.duration) return;
      const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      frame.classList.remove('ended');
      try { v.currentTime = x * v.duration; } catch (er) {}
      draw();
    };
    seek.addEventListener('pointerdown', e => { dragging = true; seek.setPointerCapture(e.pointerId); seekTo(e); });
    seek.addEventListener('pointermove', e => { if (dragging) seekTo(e); });
    seek.addEventListener('pointerup', () => { dragging = false; });
    tabs.forEach((b, k) => b.addEventListener('click', () => select(k, true)));
    chaps.forEach(b => b.addEventListener('click', () => jump(parseFloat(b.dataset.t))));

    function initSource() { if (tabs.length) select(0, false); else { load(v.dataset.src); at0(); draw(); } }
    AVF.hook(sc.id, {
      enter() {
        clearTimeout(timer);
        initSource();
        timer = setTimeout(play, sc.id === 's-overview' ? 1200 : 900);
      },
      leave() {
        clearTimeout(timer); v.pause(); frame.classList.remove('ended');
        if (document.fullscreenElement === frame) document.exitFullscreen().catch(() => {});
      },
      skip() { clearTimeout(timer); if (v.paused && !frame.classList.contains('ended')) play(); },
      key(e) {
        const n = parseInt(e.key, 10);
        if (!isNaN(n) && n >= 1) {
          if (tabs.length && n <= tabs.length) { select(n - 1, true); return true; }
          if (chaps.length && n <= chaps.length) { jump(parseFloat(chaps[n - 1].dataset.t)); return true; }
        }
        return false;
      }
    });
  }
  document.querySelectorAll('.scene.vscene').forEach(setupDeck);

  /* ---------------------------------------------------------
     FITTING gallery
     --------------------------------------------------------- */
  (function () {
    const img = document.getElementById('fitImg');
    const tags = document.getElementById('fitTags');
    const thumbs = document.getElementById('fitThumbs');
    const order = ['20261210_65ba9616', '20261207_bf61da0c', '20261207_f98d3092', '20261209_f85b667e', '20261207_5d6f967a', '20261209_515ee96c', '20261207_5519b1aa', '20261207_492f84f9', '20261209_aaf4af87', '20261207_06f49028', '20261209_27ec34c7'];
    const list = order.map(f => FITS.find(x => x.f === f));
    function show(k) {
      const d = list[k];
      img.classList.add('swap');
      setTimeout(() => {
        img.src = IMG(d.f);
        img.onload = () => img.classList.remove('swap');
        tags.innerHTML = `<span>${d.g === '남' ? '남성' : '여성'} 마네킹</span><span>${d.pc}벌 착장</span><span>${d.st}</span>
          <div class="names">${d.outer !== '-' ? `<em>아우터</em>${d.outer}<br>` : ''}<em>이너</em>${d.inner}<br><em>하의</em>${d.bottom}</div>`;
      }, 280);
      thumbs.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === k));
      const box = document.querySelector('.fit-slots');
      box.classList.toggle('html', k !== 0);
      const cell = (lbl, en, v) => v && v !== '-' ? `<div><small>${lbl}<i>${en}</i></small><span>${v}</span></div>` : `<div class="empty"><small>${lbl}<i>${en}</i></small><span>선택 안 함</span></div>`;
      document.getElementById('fitSlotHtml').innerHTML = cell('아우터', 'LAYER TOP', d.outer) + cell('이너', 'BASE TOP', d.inner) + cell('하의', 'BOTTOM', d.bottom);
      document.getElementById('fitSlotCap').textContent = k === 0 ? '실제 화면 캡처 · 아우터 / 이너 / 하의 슬롯' : '슬롯 구성 (실제 생성 이력의 상품 조합 · ' + d.date + ')';
    }
    list.forEach((d, k) => {
      const b = document.createElement('button');
      b.innerHTML = `<img src="${IMG(d.f)}" alt=""><i>${d.g} · ${d.pc}벌</i>`;
      b.addEventListener('click', () => show(k));
      thumbs.appendChild(b);
    });
    AVF.hook('s-fitting', {
      enter() { show(0); },
      key(e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          const cur = Array.from(thumbs.children).findIndex(b => b.classList.contains('on'));
          show((cur + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length); return true;
        }
        return false;
      }
    });
  })();

  /* ---------------------------------------------------------
     RECENT carousel
     --------------------------------------------------------- */
  (function () {
    const track = document.getElementById('rcTrack');
    const img = document.getElementById('rcImg');
    const slots = document.getElementById('rcSlots');
    const date = document.getElementById('rcDate');
    const sc = document.getElementById('s-recent');
    let filter = 'all', pos = 0, sel = FITS[0].f;
    function visible() { return FITS.filter(d => filter === 'all' || d.fav); }
    function render() {
      track.innerHTML = '';
      visible().forEach(d => {
        const c = document.createElement('button');
        c.className = 'rc-card' + (d.f === sel ? ' on' : '');
        c.innerHTML = `<div class="im"><img src="${IMG(d.f)}" alt=""></div>
          <div class="tx"><div class="top"><span class="pc">${d.pc}-piece</span><span class="star ${d.fav ? 'on' : ''}" title="즐겨찾기">${d.fav ? '★' : '☆'}</span></div>
          <div class="ln"><em>이너</em><b>${d.inner}</b></div><div class="ln"><em>아우터</em><b>${d.outer}</b></div><div class="ln"><em>하의</em><b>${d.bottom}</b></div>
          <div class="dt">${d.date}</div></div>`;
        c.addEventListener('click', e => {
          if (e.target.classList.contains('star')) { d.fav = !d.fav; render(); return; }
          restore(d);
        });
        track.appendChild(c);
      });
      move(0);
    }
    function restore(d) {
      sel = d.f;
      track.querySelectorAll('.rc-card').forEach((c, i) => c.classList.toggle('on', visible()[i].f === sel));
      img.classList.add('swap');
      setTimeout(() => { img.src = IMG(d.f); img.onload = () => img.classList.remove('swap'); }, 220);
      slots.innerHTML = `<div><dt>아우터</dt><dd>${d.outer}</dd></div><div><dt>이너</dt><dd>${d.inner}</dd></div><div><dt>하의</dt><dd>${d.bottom}</dd></div><div><dt>착장</dt><dd>${d.g === '남' ? '남성' : '여성'} · ${d.pc}벌 · ${d.fav ? '★ 즐겨찾기' : '최근 생성'}</dd></div>`;
      date.textContent = `생성 ${d.date} · 실제 생성 결과 이미지`;
    }
    function move(delta) {
      const n = visible().length, per = 4;
      pos = Math.max(0, Math.min(Math.max(0, n - per), pos + delta));
      track.style.transform = `translateX(${-pos * 374}px)`;
    }
    sc.querySelector('.rc-nav.prev').addEventListener('click', () => move(-2));
    sc.querySelector('.rc-nav.next').addEventListener('click', () => move(2));
    sc.querySelectorAll('.rc-tabs button').forEach(b => b.addEventListener('click', () => {
      filter = b.dataset.filter; pos = 0;
      sc.querySelectorAll('.rc-tabs button').forEach(x => x.classList.toggle('on', x === b));
      render();
    }));
    render(); restore(FITS[0]);
    let auto;
    AVF.hook('s-recent', {
      enter() {
        pos = 0; filter = 'all'; sc.querySelectorAll('.rc-tabs button').forEach((x, i) => x.classList.toggle('on', i === 0));
        render(); restore(FITS[0]);
        // gentle horizontal glide to signal the rail, then back
        clearTimeout(auto); auto = setTimeout(() => { move(3); auto = setTimeout(() => move(-3), 1600); }, 1400);
      },
      leave() { clearTimeout(auto); },
      key(e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          const v = visible(); const i = v.findIndex(d => d.f === sel);
          const j = (i + (e.key === 'ArrowDown' ? 1 : v.length - 1)) % v.length;
          restore(v[j]); if (j < pos || j >= pos + 4) { pos = 0; move(j - 1); }
          return true;
        }
        return false;
      }
    });
  })();

  /* ---------------------------------------------------------
     COST simulator — assumptions only, not actual results
     unit costs: existing report estimates (1.64 / 90~137 KRW)
     --------------------------------------------------------- */
  (function () {
    const $ = id => document.getElementById(id);
    const REC = 1.64, FIT_MIN = 90, FIT_MAX = 137;
    const won = v => Math.round(v).toLocaleString('ko-KR') + '원';
    const man = v => v >= 1e8 ? (v / 1e8).toFixed(2).replace(/\.?0+$/, '') + '억원' : v >= 1e4 ? Math.round(v / 1e4).toLocaleString('ko-KR') + '만원' : won(v);
    function calc() {
      const N = +$('simN').value, R = +$('simR').value, F = +$('simF').value, P = +$('simP').value / 100, A = +$('simA').value / 100, V = +$('simV').value;
      const outs = document.querySelectorAll('#simIn output');
      outs[0].textContent = N.toLocaleString('ko-KR') + '명';
      outs[1].textContent = R + '회';
      outs[2].textContent = F + '회';
      outs[3].textContent = Math.round(P * 100) + '%';
      outs[4].textContent = Math.round(A * 100) + '%';
      outs[5].textContent = V.toLocaleString('ko-KR') + '원';
      const recCost = N * R * REC;
      const newFits = N * F * (1 - P);
      const lo = recCost + newFits * FIT_MIN, hi = recCost + newFits * FIT_MAX;
      $('simCost').textContent = `${man(lo)} ~ ${man(hi)}`;
      $('simCostD').textContent = `추천 ${(N * R).toLocaleString('ko-KR')}회 × 1.64원 = ${won(recCost)} · 신규 착장 ${Math.round(newFits).toLocaleString('ko-KR')}장 × 90~137원 (재사용 ${Math.round(N * F * P).toLocaleString('ko-KR')}장 0원)`;
      const sales = N * A * V;
      $('simSales').textContent = man(sales);
      $('simRatio').textContent = sales > 0 ? `가정 추가 구매 금액 대비 API 비용 약 ${(lo / sales * 100).toFixed(2)}% ~ ${(hi / sales * 100).toFixed(2)}% · ${Math.round(N * A).toLocaleString('ko-KR')}명 × ${V.toLocaleString('ko-KR')}원` : '추가 구매 가정 0%';
    }
    document.querySelectorAll('#simIn input').forEach(i => i.addEventListener('input', calc));
    calc();
  })();
})();
