'use strict';

window.CryoParticles = (function () {
  const list = [];

  function spawn(x, y, color, count, speed) {
    const n = count || 14;
    const baseSpeed = speed || 95;
    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.5;
      const mag = baseSpeed * (0.4 + Math.random() * 0.8);
      const life = 0.35 + Math.random() * 0.35;
      list.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag,
        life,
        maxLife: life,
        size: 1.8 + Math.random() * 2.2,
        color: color || '#35e0f0'
      });
    }
  }

  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
  }

  function draw(ctx) {
    if (!list.length) return;
    ctx.save();
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.restore();
  }

  function clear() {
    list.length = 0;
  }

  return { spawn, update, draw, clear };
})();
