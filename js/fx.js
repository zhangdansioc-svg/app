(function (global) {
  'use strict';

  var PetApp = (global.PetApp = global.PetApp || {});
  var canvas = null;
  var ctx = null;
  var particles = [];
  var flyers = [];
  var rafId = null;

  var CONFETTI_COLORS = ['#FF8C42', '#FFB800', '#2EC486', '#4A9EFF', '#F472B6', '#A855F7'];

  function ensureCanvas() {
    if (!canvas) {
      canvas = document.getElementById('fxCanvas');
      if (canvas) {
        ctx = canvas.getContext('2d');
        resize();
        global.addEventListener('resize', resize);
      }
    }
    return Boolean(canvas && ctx);
  }

  function resize() {
    if (!canvas) return;
    var dpr = Math.min(2, global.devicePixelRatio || 1);
    canvas.width = Math.floor(global.innerWidth * dpr);
    canvas.height = Math.floor(global.innerHeight * dpr);
    canvas.style.width = global.innerWidth + 'px';
    canvas.style.height = global.innerHeight + 'px';
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function loop() {
    if (!ctx) {
      rafId = null;
      return;
    }
    ctx.clearRect(0, 0, global.innerWidth, global.innerHeight);

    var now = performance.now();

    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.985;
      p.rot += p.vrot;
      p.life -= p.decay;

      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (var j = flyers.length - 1; j >= 0; j--) {
      var f = flyers[j];
      var t = Math.min(1, (now - f.start) / f.duration);
      var ease = 1 - Math.pow(1 - t, 2);
      var cx = f.x0 + (f.x1 - f.x0) * ease;
      var arc = -Math.sin(t * Math.PI) * 78;
      var cy = f.y0 + (f.y1 - f.y0) * ease + arc;
      var scale = 1.25 - t * 0.45;

      ctx.save();
      ctx.font = Math.round(28 * scale) + 'px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.emoji, cx, cy);
      ctx.restore();

      if (t >= 1) {
        flyers.splice(j, 1);
        burstSparks(f.x1, f.y1, '#FF8C42', 16);
        if (typeof f.onArrive === 'function') {
          try { f.onArrive(); } catch (e) {}
        }
      }
    }

    if (particles.length || flyers.length) {
      rafId = global.requestAnimationFrame(loop);
    } else {
      rafId = null;
    }
  }

  function kick() {
    if (!ensureCanvas()) return;
    if (!rafId) {
      rafId = global.requestAnimationFrame(loop);
    }
  }

  function burstConfetti(count) {
    if (!ensureCanvas()) return;
    var n = count || 64;
    var cx = global.innerWidth / 2;
    var cy = global.innerHeight * 0.36;
    for (var i = 0; i < n; i++) {
      var angle = Math.random() * Math.PI * 2;
      var speed = 3 + Math.random() * 9;
      particles.push({
        x: cx + (Math.random() - 0.5) * 40,
        y: cy + (Math.random() - 0.5) * 30,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4,
        gravity: 0.24,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.25,
        size: 7 + Math.random() * 7,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        shape: i % 3 === 0 ? 'circle' : 'rect',
        life: 1,
        decay: 0.011 + Math.random() * 0.008
      });
    }
    kick();
  }

  function burstSparks(x, y, color, count) {
    if (!ensureCanvas()) return;
    var n = count || 18;
    for (var i = 0; i < n; i++) {
      var angle = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      var speed = 2 + Math.random() * 4.8;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        gravity: 0.14,
        rot: 0,
        vrot: 0,
        size: 5 + Math.random() * 5,
        color: color || CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        shape: 'circle',
        life: 1,
        decay: 0.025 + Math.random() * 0.015
      });
    }
    kick();
  }

  function flyItem(emoji, fromEl, toEl, onArrive) {
    if (!ensureCanvas() || !fromEl || !toEl) {
      if (typeof onArrive === 'function') onArrive();
      return;
    }
    var r1 = fromEl.getBoundingClientRect();
    var r2 = toEl.getBoundingClientRect();
    flyers.push({
      emoji: emoji || '🍓',
      x0: r1.left + r1.width / 2,
      y0: r1.top + r1.height / 2,
      x1: r2.left + r2.width / 2,
      y1: r2.top + r2.height / 2,
      start: performance.now(),
      duration: 460,
      onArrive: onArrive
    });
    kick();
  }

  PetApp.FX = {
    burstConfetti: burstConfetti,
    burstSparks: burstSparks,
    flyItem: flyItem
  };
})(window);
