/* Shared behaviour for / and /fa/. Loaded at the end of <body>. */

/*FIELD*/
function startField(canvas, getAccent) {
  var ctx = canvas.getContext('2d');
  var W = 0, H = 0, dpr = 1, pts = [], raf = 0, sy = 0;
  var m = { x: -9999, y: -9999, nx: 0, ny: 0, sx: 0, sy: 0 };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function seed() {
    var n = Math.min(190, Math.round(W * H / 8500));
    pts = [];
    for (var i = 0; i < n; i++) {
      var z = 0.2 + Math.random() * 0.8;
      var bx = Math.random() * W, by = Math.random() * H;
      pts.push({ bx: bx, by: by, x: bx, y: by, vx: 0, vy: 0, z: z });
    }
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
  }
  function onMove(e) {
    var r = canvas.getBoundingClientRect();
    m.x = e.clientX - r.left; m.y = e.clientY - r.top;
    m.nx = (m.x / W) * 2 - 1; m.ny = (m.y / H) * 2 - 1;
  }
  function onOut() { m.x = -9999; m.y = -9999; m.nx = 0; m.ny = 0; }
  function onScroll() { sy = window.scrollY || document.documentElement.scrollTop || 0; }
  function frame() {
    if (document.hidden) { raf = 0; return; }
    m.sx += (m.nx - m.sx) * 0.08; m.sy += (m.ny - m.sy) * 0.08;
    var accent = getAccent();
    ctx.clearRect(0, 0, W, H);
    var R = 150, i, j, p, q, dx, dy, d;
    for (i = 0; i < pts.length; i++) {
      p = pts[i];
      var tx = p.bx - m.sx * 40 * p.z;
      var ty = p.by - m.sy * 40 * p.z - sy * 0.12 * p.z;
      ty = ((ty % H) + H) % H;
      if (Math.abs(ty - p.y) > H / 2) { p.y += ty > p.y ? H : -H; }
      dx = p.x - m.x; dy = p.y - m.y; d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d < R) { var f = (1 - d / R) * 2.4 * p.z; p.vx += dx / d * f; p.vy += dy / d * f; }
      p.vx += (tx - p.x) * 0.045; p.vy += (ty - p.y) * 0.045;
      p.vx *= 0.86; p.vy *= 0.86;
      p.x += p.vx; p.y += p.vy;
      p.near = d < R;
    }
    for (i = 0; i < pts.length; i++) {
      p = pts[i];
      for (j = i + 1; j < pts.length; j++) {
        q = pts[j]; dx = p.x - q.x; dy = p.y - q.y;
        if (dx > 110 || dx < -110 || dy > 110 || dy < -110) continue;
        d = Math.sqrt(dx * dx + dy * dy);
        if (d < 110) {
          ctx.strokeStyle = (p.near || q.near) ? accent : '#A3ABBA';
          ctx.globalAlpha = (1 - d / 110) * ((p.near || q.near) ? 0.35 : 0.1) * Math.min(p.z, q.z);
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
        }
      }
    }
    for (i = 0; i < pts.length; i++) {
      p = pts[i];
      ctx.globalAlpha = p.near ? 0.95 : 0.2 + 0.5 * p.z;
      ctx.fillStyle = p.near ? accent : '#A3ABBA';
      ctx.beginPath(); ctx.arc(p.x, p.y, 0.7 + 1.6 * p.z, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!reduce) raf = requestAnimationFrame(frame);
  }
  function onVis() { if (!document.hidden && !raf && !reduce) frame(); }
  document.addEventListener('visibilitychange', onVis);
  resize(); onScroll(); frame();
  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', onMove);
  document.addEventListener('mouseleave', onOut);
  window.addEventListener('scroll', onScroll, { passive: true });
  return function () {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    window.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseleave', onOut);
    window.removeEventListener('scroll', onScroll);
    document.removeEventListener('visibilitychange', onVis);
  };
}
/*ENDFIELD*/
/*BOT*/
// The header robot's little world: the whole header strip, edge to edge. A firefly lives
// there too, wandering and resting on things (sometimes on the robot's antenna); now and then
// the robot chases it. The robot sleeps in a bed it pulls out, under a blanket.
// It sleeps, wakes, wanders and picks a random activity each time (about 20 of them).
// Calm activities are favoured while the visitor is reading further down the page.
// Over a link or button it becomes click-through (is-ghost) so it never blocks navigation,
// and it only settles for long activities on free spots. Hover pauses its walking and shows
// the greeting; hover or click wakes it; a click makes it hop with a heart. Eyes follow the mouse.
// Nothing runs with reduced motion.
function startBot(el) {
  if (!el) return function () {};
  var hdr = el.parentElement;
  var dir = el.querySelector('.bot-dir');
  var eyes = el.querySelector('.bot-eyes');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var x = 0, facing = 1, alive = true, hover = false, timer = 0, raf = 0, hopT = 0;
  var state = '', ghost = false, paused = false, hop = false;
  var recent = [], wantWave = false, eyeRaf = 0, mx = 0, my = 0, io = null, lastMouse = 0, ffHead = false;
  var BW = 30, ff = null, ffRaf = 0;

  function W() { return hdr.clientWidth; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function wait(ms, fn) { clearTimeout(timer); timer = setTimeout(fn, ms); }
  function has(k) { return (' ' + state + ' ').indexOf(' ' + k + ' ') >= 0; }
  function moving() { return /walking|sweeping|running|chasing/.test(state); }
  function render() {
    el.className = 'bot' + (state ? ' ' + state.split(' ').map(function (k) { return 'is-' + k; }).join(' ') : '') +
      (ghost ? ' is-ghost' : '') + (paused ? ' is-paused' : '') + (hop ? ' is-hop' : '') + (facing < 0 ? ' is-left' : '') + (ffHead ? ' is-ffhead' : '');
  }
  function mode(m) { state = m || ''; paused = hover && moving(); render(); }
  function face(d) { facing = d; dir.style.transform = 'scaleX(' + d + ')'; render(); }
  // clickable things in the header, as [left, right, top, bottom] in header coordinates
  function spans() {
    var h = hdr.getBoundingClientRect(), out = [];
    hdr.querySelectorAll('a, button, [role="button"]').forEach(function (a) {
      var r = a.getBoundingClientRect();
      if (r.width) out.push([r.left - h.left, r.right - h.left, r.top - h.top, r.bottom - h.top]);
    });
    return out;
  }
  // would a box at robot position px (width w, offset off) in the robot's lane cover a clickable thing?
  function overlaps(px, sp, w, off) {
    sp = sp || spans(); w = w || BW; off = off || 0;
    var H = hdr.clientHeight, top = H - 24;
    for (var i = 0; i < sp.length; i++)
      if (px + off + w > sp[i][0] - 4 && px + off < sp[i][1] + 4 && sp[i][3] > top) return true;
    return false;
  }
  // click-through whenever the robot's actual box (jumps, ladder, balloon included) touches a link
  function ghostCheck() {
    var a = el.querySelector('.bot-act'); if (!a) return;
    var r = a.getBoundingClientRect(), h = hdr.getBoundingClientRect(), sp = spans(), g = false;
    var l = r.left - h.left, rt = r.right - h.left, t = r.top - h.top, b = r.bottom - h.top;
    for (var i = 0; i < sp.length && !g; i++) g = rt > sp[i][0] - 2 && l < sp[i][1] + 2 && b > sp[i][2] - 2 && t < sp[i][3] + 2;
    if (g !== ghost) { ghost = g; render(); }
  }
  function place() {
    el.style.transform = 'translateX(' + Math.round(x) + 'px)';
    ghostCheck();
  }
  function clampX(v) { return Math.max(4, Math.min(W() - BW - 4, v)); }
  function freeX(w, off) {
    var sp = spans(), all = [], near = [], v, lo = 4 - Math.min(0, off || 0), hi = W() - Math.max(BW, (w || BW) + (off || 0)) - 4;
    for (v = lo; v <= hi; v += 6) if (!overlaps(v, sp, w, off)) { all.push(v); if (Math.abs(v - x) < 380) near.push(v); }
    var pool = near.length && Math.random() < 0.65 ? near : all;
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : x;
  }

  // walk / run / sweep to tx at speed px/s; pauses while hovered
  function moveTo(tx, speed, m, done, free) {
    if (!free) tx = clampX(tx);
    var d = tx >= x ? 1 : -1;
    face(d); mode(m);
    var prev = performance.now();
    function step(now) {
      if (!alive) return;
      var dt = Math.min(50, now - prev); prev = now;
      if (!hover) {
        x += d * speed * dt / 1000;
        if ((d > 0 && x >= tx) || (d < 0 && x <= tx)) { x = tx; place(); done(); return; }
        place();
      }
      raf = requestAnimationFrame(step);
    }
    raf = requestAnimationFrame(step);
  }
  function hold(m, ms, done) { mode(m); wait(ms, function () { mode(''); wait(350, done); }); }
  function goFree(done, w, off) {
    if (!overlaps(x, null, w, off) && (w || Math.random() < 0.5)) { done(); return; }
    moveTo(freeX(w, off), 52, 'walking', function () { mode(''); wait(250, done); }, true);
  }
  function settle(m, a, b) { return function (done) { goFree(function () { hold(m, rnd(a, b), done); }); }; }
  // bed: pull it out, climb in, lie down, blanket over; wake: blanket off, sit up, stretch, hop down
  function bedtime(done) {
    goFree(function () {
      face(1); mode('bed bedin');
      wait(700, function () { mode('bed bedclimb');
        wait(900, function () { mode('bed lying liedown');
          wait(750, function () { mode('bed lying tucked');
            wait(900, function () { mode('bed lying tucked asleep'); wait(rnd(14000, 24000), function () { wake(done); }); });
          });
        });
      });
    }, 56, -4);
  }
  function wake(done) {
    clearTimeout(timer); cancelAnimationFrame(raf);
    mode('bed lying');
    wait(700, function () { mode('bed situp');
      wait(750, function () { mode('bed onbed stretching');
        wait(2200, function () { mode('bed hopdown');
          wait(650, function () { mode(''); wait(800, done || after); });
        });
      });
    });
  }

  var A = {
    walk: function (done) {
      var dist = rnd(80, 420), d = Math.random() < 0.5 ? -1 : 1, tx = x + d * dist;
      if (tx < 4 || tx > W() - BW - 4) tx = x - d * dist;
      moveTo(tx, 52, 'walking', function () { mode(''); done(); });
    },
    run: function (done) {
      var tx = x < W() / 2 ? rnd(W() * 0.6, W() - BW - 4) : rnd(4, W() * 0.4);
      moveTo(tx, 125, 'running', function () { mode(''); wait(300, done); });
    },
    sweep: function (done) {
      var d = x > W() / 2 ? -1 : 1;
      moveTo(x + d * rnd(130, 240), 20, 'sweeping', function () { mode(''); wait(350, done); });
    },
    dust: function (done) {
      var hl = hdr.getBoundingClientRect().left, items = [];
      hdr.querySelectorAll('.page-count, nav a, nav [lang], nav div > span').forEach(function (n) {
        var r = n.getBoundingClientRect(); if (r.width > 8) items.push(r);
      });
      if (!items.length) { hold('dusting', 3800, done); return; }
      var r = items[Math.floor(Math.random() * items.length)];
      var onRight = (r.left + r.right) / 2 - hl < x + BW / 2;
      var tx = onRight ? r.right - hl + 1 : r.left - hl - BW - 1;
      moveTo(tx, 60, 'walking', function () { face(onRight ? -1 : 1); hold('dusting', 4000, done); });
    },
    tea: settle('sitting tea', 8500, 11000),
    dangle: settle('sitting dangling', 6000, 8000),
    laptop: settle('sitting laptop', 9000, 12000),
    read: settle('sitting reading', 9000, 12000),
    campfire: settle('sitting campfire', 9000, 12000),
    juggle: settle('juggling', 5000, 6500),
    music: settle('music', 6000, 8000),
    bubbles: settle('bubbles', 6000, 7500),
    jacks: settle('jacks', 3000, 3001),
    wave: function (done) { hold('waving', 1800, done); },
    photo: function (done) {
      goFree(function () { face(Math.random() < 0.5 ? 1 : -1); hold('photo', 3600, done); });
    },
    plane: function (done) {
      goFree(function () { face(x < W() / 2 ? 1 : -1); hold('plane', 3100, done); });
    },
    sleep: bedtime,
    fish: function (done) {
      goFree(function () {
        mode('sitting fishing');
        wait(rnd(7000, 9000), function () { hold('sitting fishing caught', 2600, done); });
      });
    },
    balloon: function (done) {
      goFree(function () {
        mode('balloon');
        wait(6000, function () { hold('popped', 900, done); });
      });
    },
    chase: function (done) {
      if (!ff) { A.run(done); return; }
      ff.mode = 'flee'; mode('chasing');
      var end = performance.now() + rnd(3800, 5800), prev = performance.now();
      function step(now) {
        if (!alive) return;
        var dt = Math.min(50, now - prev) / 1000; prev = now;
        if (!hover) {
          var t = ff.x - BW / 2, d = t > x ? 1 : -1;
          if (Math.abs(t - x) > 3) { if (d !== facing) face(d); x = clampX(x + d * 82 * dt); place(); }
        }
        if (now > end) {
          ff.mode = 'escape'; ff.ex = ff.x < W() / 2 ? W() - 24 : 24;
          hold('escaped', 1500, done); return;
        }
        raf = requestAnimationFrame(step);
      }
      raf = requestAnimationFrame(step);
    },
    stumble: function (done) {
      var tx = x < W() / 2 ? x + rnd(160, 300) : x - rnd(160, 300), mid = (x + clampX(tx)) / 2;
      moveTo(mid, 56, 'walking', function () {
        hold('stumble', 2600, function () {
          hold('dustoff', 1200, function () { moveTo(tx, 52, 'walking', function () { mode(''); done(); }); });
        });
      });
    },
    idea: function (done) { hold('idea', 1700, function () { A.run(done); }); },
    peek: function (done) {
      var toRight = x > W() / 2;
      moveTo(toRight ? W() + 12 : -BW - 12, 60, 'walking', function () {
        mode(''); x = toRight ? -BW - 12 : W() + 12; place();
        face(toRight ? 1 : -1);
        wait(900, function () {
          moveTo(toRight ? -13 : W() - BW + 13, 30, 'walking', function () {
            mode('peeking');
            wait(2300, function () { moveTo(freeX(), 52, 'walking', function () { mode(''); done(); }); });
          }, true);
        });
      }, true);
    }
  };
  var weights = { walk: 16, run: 6, sweep: 6, dust: 7, tea: 6, dangle: 4, wave: 3, sleep: 4, laptop: 6, read: 5,
    fish: 6, juggle: 5, music: 5, bubbles: 5, campfire: 5, photo: 4, jacks: 4, balloon: 4, plane: 5, chase: 4,
    stumble: 3, idea: 3, peek: 4 };
  var calm = { chase: 0, tea: 1, dangle: 1, sleep: 1, laptop: 1, read: 1, fish: 1, campfire: 1, bubbles: 1, music: 1, walk: 1 };
  function reading() { return (window.scrollY || document.documentElement.scrollTop || 0) > window.innerHeight * 0.6; }
  function next() {
    if (!alive) return;
    if (hover) { wait(400, next); return; }
    if (wantWave) { wantWave = false; A.wave(after); return; }
    var rd = reading(), total = 0, k, pool = [];
    for (k in weights) {
      if (k !== 'walk' && recent.indexOf(k) >= 0) continue;
      var w = weights[k] * (rd ? (calm[k] ? 1.6 : 0.35) : 1);
      pool.push([k, w]); total += w;
    }
    var r = Math.random() * total, pick = 'walk';
    for (var i = 0; i < pool.length; i++) { r -= pool[i][1]; if (r <= 0) { pick = pool[i][0]; break; } }
    if (pick !== 'walk') { recent.push(pick); if (recent.length > 4) recent.shift(); }
    A[pick](after);
  }
  function after() { wait(rnd(4000, 8000), next); }

  function onEnter() {
    hover = true;
    if (moving()) { paused = true; render(); }
    if (has('asleep')) wake();
  }
  function onLeave() { hover = false; if (paused) { paused = false; render(); } }
  function onClick() {
    if (has('asleep')) { wake(); return; }
    hop = false; render(); void el.offsetWidth; hop = true; render();
    clearTimeout(hopT); hopT = setTimeout(function () { hop = false; render(); }, 950);
  }
  function onResize() { if (x > 4 && x < W()) { x = clampX(x); place(); } }
  function onMouse(e) {
    mx = e.clientX; my = e.clientY; lastMouse = performance.now();
    if (eyeRaf) return;
    eyeRaf = requestAnimationFrame(function () {
      eyeRaf = 0;
      var r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 3;
      var ex = Math.max(-1, Math.min(1, (mx - cx) / 260)) * 1.3 * facing;
      var ey = Math.max(-1, Math.min(1, (my - cy) / 260)) * 0.9;
      eyes.style.transform = 'translate(' + ex.toFixed(2) + 'px,' + ey.toFixed(2) + 'px)';
    });
  }

  // ---- the firefly ----
  function antenna() {
    var a = el.querySelector('.bot-ant'); if (!a) return null;
    var r = a.getBoundingClientRect(), h = hdr.getBoundingClientRect();
    return { x: r.left + r.width / 2 - h.left, y: r.top - h.top - 1.2 };
  }
  function ffTarget() { ff.tx = rnd(14, W() - 14); ff.ty = rnd(8, hdr.clientHeight - 12); }
  function ffSpot() {
    var r = Math.random();
    if (r < 0.3 && !moving() && !has('bed')) return { bot: true };
    if (r < 0.75) {
      var items = [], hl = hdr.getBoundingClientRect();
      hdr.querySelectorAll('nav a, .page-count, nav [lang]').forEach(function (n) { var b = n.getBoundingClientRect(); if (b.width > 8) items.push(b); });
      if (items.length) {
        var b = items[Math.floor(Math.random() * items.length)];
        return { x: rnd(b.left + 4, b.right - 4) - hl.left, y: b.top - hl.top - 1 };
      }
    }
    return { x: rnd(14, W() - 14), y: hdr.clientHeight - 1.5 };
  }
  function ffStep(now) {
    if (!alive) return;
    var dt = Math.min(50, now - (ff.prev || now)) / 1000; ff.prev = now; ff.t += dt;
    var rd = reading(), cap = rd ? 20 : 34, H = hdr.clientHeight, tx = ff.tx, ty = ff.ty, bc = x + BW / 2;
    if (ff.mode === 'rest' || ff.mode === 'torest') {
      var p = ff.spot.bot ? antenna() : ff.spot;
      if (!p || (ff.spot.bot && (moving() || has('bed')))) { ff.mode = 'wander'; ffTarget(); }
      else { tx = p.x; ty = p.y; }
    } else if (ff.mode === 'flee') {
      var side = ff.x >= bc ? 1 : -1;
      if ((ff.x < 34 && side < 0) || (ff.x > W() - 34 && side > 0)) side = -side;
      tx = bc + side * 72; ty = 16 + Math.sin(ff.t * 2.4) * 9; cap = 105;
    } else if (ff.mode === 'escape') { tx = ff.ex; ty = 6; cap = 140; }
    var dx = tx - ff.x, dy = ty - ff.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (ff.mode === 'rest') { ff.x = tx; ff.y = ty; ff.vx = ff.vy = 0; }
    else {
      var k = Math.min(1, dt * (ff.mode === 'torest' ? 4 : 2.2)), sp = Math.min(cap, d * 3);
      ff.vx += (dx / d * sp - ff.vx) * k; ff.vy += (dy / d * sp - ff.vy) * k;
      ff.x += ff.vx * dt + (ff.mode === 'torest' ? 0 : Math.sin(ff.t * 3.1) * 0.35);
      ff.y += ff.vy * dt + (ff.mode === 'torest' ? 0 : Math.cos(ff.t * 2.3) * 0.4);
    }
    if (ff.mode === 'wander' && d < 6) {
      if (Math.random() < (rd ? 0.45 : 0.3)) { ff.mode = 'torest'; ff.spot = ffSpot(); } else ffTarget();
    } else if (ff.mode === 'torest' && d < 1.5) {
      ff.mode = 'rest'; ff.until = now + rnd(2500, rd ? 7000 : 4500);
    } else if (ff.mode === 'rest' && now > ff.until) { ff.mode = 'wander'; ffTarget(); }
    else if (ff.mode === 'escape' && d < 12) { ff.mode = 'wander'; ffTarget(); }
    ff.x = Math.max(6, Math.min(W() - 6, ff.x)); ff.y = Math.max(3, Math.min(H + 2, ff.y));
    ff.el.style.transform = 'translate(' + ff.x.toFixed(1) + 'px,' + ff.y.toFixed(1) + 'px)';
    var restCls = ff.mode === 'rest' ? 'bot-ff is-rest' : 'bot-ff';
    if (ff.el.className !== restCls) ff.el.className = restCls;
    var onHead = ff.mode === 'rest' && !!ff.spot.bot;
    if (onHead !== ffHead) { ffHead = onHead; render(); }
    // when the mouse has been still a while, the robot watches the firefly
    if (eyes && now - lastMouse > 2500 && Math.abs(ff.x - bc) < 170) {
      var r = el.getBoundingClientRect(), h = hdr.getBoundingClientRect();
      var ex = Math.max(-1, Math.min(1, (ff.x + h.left - r.left - r.width / 2) / 120)) * 1.3 * facing;
      var ey = Math.max(-1, Math.min(1, (ff.y + h.top - r.top - r.height / 3) / 120)) * 0.9;
      eyes.style.transform = 'translate(' + ex.toFixed(2) + 'px,' + ey.toFixed(2) + 'px)';
    }
    ghostCheck();
    ffRaf = requestAnimationFrame(ffStep);
  }
  function startFF() {
    var d = document.createElement('div');
    d.className = 'bot-ff'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = '<svg width="16" height="16" viewBox="-8 -8 16 16"><circle class="ff-glow" r="6" fill="#FFE9A8"></circle>' +
      '<ellipse class="ff-wing" cx="-1.7" cy="-1.9" rx="1.9" ry="1" fill="#EEF1F6"></ellipse>' +
      '<ellipse class="ff-wing" cx="1.7" cy="-1.9" rx="1.9" ry="1" fill="#EEF1F6"></ellipse><circle r="1.6" fill="#FFF6D0"></circle></svg>';
    hdr.appendChild(d);
    ff = { el: d, x: W() * 0.72, y: 22, vx: 0, vy: 0, t: 0, mode: 'wander', spot: null, until: 0, ex: 0, prev: 0 };
    ffTarget();
    ffRaf = requestAnimationFrame(ffStep);
  }

  x = clampX(W() * 0.38); place(); face(1);
  el.addEventListener('mouseenter', onEnter); el.addEventListener('mouseleave', onLeave);
  el.addEventListener('click', onClick);
  window.addEventListener('resize', onResize);
  if (!reduce) {
    if (eyes) window.addEventListener('mousemove', onMouse, { passive: true });
    var contact = document.getElementById('contact');
    if (contact && 'IntersectionObserver' in window) {
      io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          wantWave = true;
          if (state === '' && !hover) wait(300, next);
        });
      }, { threshold: 0.4 });
      io.observe(contact);
    }
    if (overlaps(x, null, 56, -4)) { x = freeX(56, -4); place(); }
    mode('bed lying tucked asleep');
    wait(rnd(4500, 6500), function () { wake(); });
    startFF();
  }
  function stop() {
    alive = false; clearTimeout(timer); clearTimeout(hopT); cancelAnimationFrame(raf); cancelAnimationFrame(eyeRaf); cancelAnimationFrame(ffRaf);
    if (ff && ff.el.parentNode) ff.el.parentNode.removeChild(ff.el);
    if (io) io.disconnect();
    el.removeEventListener('mouseenter', onEnter); el.removeEventListener('mouseleave', onLeave);
    el.removeEventListener('click', onClick);
    window.removeEventListener('resize', onResize); window.removeEventListener('mousemove', onMouse);
  }
  el.__botStop = stop;
  el.__botDo = function (n) { clearTimeout(timer); cancelAnimationFrame(raf); A[n](after); };
  el.__botActs = Object.keys(A);
  return stop;
}
/*ENDBOT*/
/*SCROLLFX*/
function startScrollFX(doc) {
  var root = doc.documentElement, win = doc.defaultView || window;
  var reduce = win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hero = doc.querySelector('.hero');
  var cand = Array.prototype.slice.call(doc.querySelectorAll('section:not(.hero) > *, section:not(.hero) article, #experience > div:last-child > div, footer > div > *'));
  var targets = cand.filter(function (el) { return !cand.some(function (o) { return o !== el && el.contains(o); }); });
  var io = null, raf = 0;
  targets.forEach(function (el) {
    var sibs = targets.filter(function (o) { return o.parentElement === el.parentElement; });
    el.setAttribute('data-reveal', ''); el.setAttribute('data-from', 'bottom');
    el.style.setProperty('--d', Math.min(sibs.indexOf(el) * 90, 450) + 'ms');
  });
  if (!reduce && 'IntersectionObserver' in win) {
    root.classList.add('fx');
    io = new win.IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); }
        else { e.target.classList.remove('in'); e.target.setAttribute('data-from', e.boundingClientRect.top < 0 ? 'top' : 'bottom'); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    targets.forEach(function (el) { io.observe(el); });
  }
  function update() {
    raf = 0;
    var y = win.scrollY || root.scrollTop || 0;
    if (hero && !reduce) hero.style.setProperty('--p', Math.min(1, Math.max(0, y / (hero.offsetHeight || 1))).toFixed(3));
    var max = Math.max(1, root.scrollHeight - win.innerHeight);
    root.style.setProperty('--progress', Math.min(1, y / max).toFixed(4));
  }
  function onScroll() { if (!raf) raf = win.requestAnimationFrame(update); }

  // pages: counter in the header (free scrolling, no snap)
  var pages = Array.prototype.slice.call(doc.querySelectorAll('[data-page]'));
  var header = doc.querySelector('header');
  var counter = doc.querySelector('.page-count');
  var current = -1;
  function headH() { return header ? header.offsetHeight : 0; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function updateCounter() {
    if (!pages.length || !counter) return;
    var line = headH() + (win.innerHeight - headH()) * 0.4, idx = 0;
    pages.forEach(function (p, i) { if (p.getBoundingClientRect().top <= line) idx = i; });
    if (idx !== current) {
      current = idx;
      counter.textContent = pad(idx + 1) + ' / ' + pad(pages.length) + '  ·  ' + pages[idx].getAttribute('data-page');
    }
  }
  function onSnapScroll() {
    updateCounter();
  }
  win.addEventListener('scroll', onSnapScroll, { passive: true });
  updateCounter();
  win.addEventListener('scroll', onScroll, { passive: true });
  win.addEventListener('resize', onScroll);
  update();
  return function () {
    if (io) io.disconnect();
    win.removeEventListener('scroll', onScroll); win.removeEventListener('resize', onScroll);
    win.removeEventListener('scroll', onSnapScroll);
    if (raf) win.cancelAnimationFrame(raf);
  };
}
/*ENDSCROLLFX*/

startField(document.getElementById('field'), function(){return '#8AA4FF';});
startBot(document.querySelector('.bot'));
startScrollFX(document);
(function(){
  var hero=document.getElementById('top'); var depth=24; var k={l1:0.25,l2:0.6,l3:1.3};
  var layers=document.querySelectorAll('[data-layer]');
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  function set(mx,my){layers.forEach(function(g){var f=k[g.dataset.layer];g.style.transform='translate('+Math.round(-mx*depth*f)+'px,'+Math.round(-my*depth*f)+'px)';});}
  hero.addEventListener('mousemove',function(e){var r=hero.getBoundingClientRect();set((e.clientX-r.left)/r.width*2-1,(e.clientY-r.top)/r.height*2-1);});
  hero.addEventListener('mouseleave',function(){set(0,0);});
})();

/*METEOR*/
function startMeteor(doc) {
  var win = doc.defaultView || window;
  var reduce = win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in win)) return function () {};
  var els = Array.prototype.slice.call(doc.querySelectorAll('[data-meteor], #work article, #experience .xp a, .hobby-icon'));
  var io = new win.IntersectionObserver(function (entries) {
    var n = 0;
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.style.setProperty('--md', (450 + n++ * 160) + 'ms');
      e.target.classList.add('meteor-go');   // once only
      io.unobserve(e.target);
    });
  }, { threshold: 0.35 });
  els.forEach(function (el) { el.classList.add('meteor'); io.observe(el); });
  return function () { io.disconnect(); };
}
/*ENDMETEOR*/

startMeteor(document);

/*CONTACTFORM*/
(function () {
  var f = document.getElementById('contact-form'); if (!f) return;
  var key = f.querySelector('[name=access_key]');
  if (!key || !key.value || key.value.indexOf('YOUR_') === 0) { f.style.display = 'none'; return; }
  var btn = f.querySelector('.cf-send'), st = f.querySelector('.cf-status');
  function say(msg, cls) { st.textContent = msg; st.className = 'cf-status' + (cls ? ' ' + cls : ''); }
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!f.checkValidity()) { f.reportValidity(); return; }
    var data = Object.fromEntries(new FormData(f));
    if (!data.access_key || data.access_key.indexOf('YOUR_') === 0) { say(f.dataset.notset, 'err'); return; }
    btn.disabled = true; say(f.dataset.sending);
    var ctl = 'AbortController' in window ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);
    fetch('https://api.web3forms.com/submit', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(data), signal: ctl ? ctl.signal : undefined
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok && j.success, j: j }; }); })
      .then(function (res) { if (res.ok) { f.reset(); say(f.dataset.ok, 'ok'); } else say(f.dataset.err, 'err'); })
      .catch(function () { say(f.dataset.err, 'err'); })
      .then(function () { clearTimeout(to); btn.disabled = false; });
  });
})();
