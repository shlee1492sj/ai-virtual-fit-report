/* AVF web loader (GitHub Pages build)
   - first scene: images + fonts loaded and decoded before the opening animation starts (window.AVF_READY)
   - other scenes: images are attached when the neighbouring scene becomes active, then the rest in the background one scene at a time
   - videos: never downloaded up front; only the next scene's first video is warmed up while the current scene is shown */
(function () {
  'use strict';
  var scenes = Array.prototype.slice.call(document.querySelectorAll('.scene'));
  if (!scenes.length) return;

  function attach(root) {
    if (!root) return;
    var imgs = root.querySelectorAll('img[data-wsrc]');
    for (var i = 0; i < imgs.length; i++) {
      imgs[i].setAttribute('src', imgs[i].getAttribute('data-wsrc'));
      imgs[i].removeAttribute('data-wsrc');
    }
  }
  function settle(img) {
    var dec = function () { return img.decode ? img.decode().catch(function () {}) : Promise.resolve(); };
    if (img.complete && img.naturalWidth) return dec();
    if (!img.getAttribute('src')) return Promise.resolve();
    return new Promise(function (r) {
      img.addEventListener('load', function () { dec().then(r); }, { once: true });
      img.addEventListener('error', function () { r(); }, { once: true });
    });
  }
  function ready(root) {
    return Promise.all(Array.prototype.map.call(root ? root.querySelectorAll('img[src]') : [], settle));
  }

  // first scene to show (respects #hash deep links like the presentation does)
  var first = 0;
  scenes.forEach(function (s, i) { if ('#' + s.id === location.hash) first = i; });
  attach(scenes[first]);
  var fontLoads = [];
  if (document.fonts && document.fonts.load) {
    fontLoads = ['400 16px NotoSansKR', '700 16px NotoSansKR', '500 16px NotoSerifKR'].map(function (f) {
      return document.fonts.load(f).catch(function () {});
    });
  }
  window.AVF_READY = Promise.all(fontLoads.concat([ready(scenes[first])]));

  // ---- videos: warm up only the next scene's first video ----
  var warm = null;
  function videoPath(sc) {
    if (!sc) return null;
    var tab = sc.querySelector('.vs-tabs button[data-src]');
    if (tab) return tab.getAttribute('data-src');
    var v = sc.querySelector('video[data-src]');
    return v ? v.getAttribute('data-src') : null;
  }
  function dropWarm() {
    if (!warm) return;
    var w = warm; warm = null;
    setTimeout(function () { w.removeAttribute('src'); try { w.load(); } catch (e) {} }, 4000);
  }
  function warmUp(sc) {
    var p = videoPath(sc);
    if (warm && warm.getAttribute('data-p') === p) return;
    dropWarm();
    if (!p) return;
    warm = document.createElement('video');
    warm.muted = true; warm.preload = 'auto'; warm.setAttribute('data-p', p);
    warm.src = p;
  }

  // ---- react to scene changes ----
  var started = false;
  function onActive(i) {
    attach(scenes[i]); attach(scenes[i + 1]); attach(scenes[i - 1]);
    if (warm && warm.getAttribute('data-p') === videoPath(scenes[i])) dropWarm();
    warmUp(scenes[i + 1]);
    if (!started) { started = true; setTimeout(function () { idleQueue(i); }, 2500); }
  }
  var mo = new MutationObserver(function (recs) {
    recs.forEach(function (r) {
      var sc = r.target;
      if (sc.classList.contains('active') && !(r.oldValue || '').match(/\bactive\b/)) onActive(scenes.indexOf(sc));
    });
  });
  scenes.forEach(function (s) { mo.observe(s, { attributes: true, attributeFilter: ['class'], attributeOldValue: true }); });

  // ---- background: remaining scene images, in slide order starting after the current one, one scene at a time ----
  function idleQueue(from) {
    var order = [];
    for (var k = 1; k <= scenes.length; k++) order.push(scenes[(from + k) % scenes.length]);
    order.push(document.body); // images outside scenes (drawers, etc.)
    var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 200); };
    (function step() {
      var sc = order.shift();
      if (!sc) return;
      idle(function () { attach(sc); ready(sc).then(function () { setTimeout(step, 50); }); }, { timeout: 3000 });
    })();
  }
})();
