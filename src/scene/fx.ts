import { getView } from './view';

// Short-lived snow particles in scene space (plow spray, ball crumbs, melting snowmen).
type P = { x: number; y: number; vx: number; vy: number; r: number; life: number; floor: number; shade?: boolean };
const ps: P[] = [];

export function spray(x: number, y: number, n: number, opts: { vx?: number; spread?: number; up?: number; r?: number } = {}) {
  if (ps.length > 900) return;
  for (let i = 0; i < n; i++)
    ps.push({
      x: x + (Math.random() - 0.5) * (opts.spread ?? 30),
      y,
      vx: (opts.vx ?? 0) + (Math.random() - 0.5) * 220,
      vy: -(opts.up ?? 260) * (0.4 + Math.random() * 0.8),
      r: (opts.r ?? 5) * (0.5 + Math.random()),
      life: 1,
      floor: y + 10 + Math.random() * 30,
    });
}

// big tumbling chunks of a smashed snowman
export function chunks(x: number, y: number, r: number, floor: number, n: number, push = 0) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.random() * r * 0.8;
    ps.push({
      x: x + Math.cos(a) * d, y: y + Math.sin(a) * d,
      vx: Math.cos(a) * (150 + Math.random() * 350) + push,
      vy: -150 - Math.random() * 450,
      r: r * (0.08 + Math.random() * 0.16), life: 1.6 + Math.random() * 0.8,
      floor: floor - Math.random() * 30, shade: true,
    });
  }
}

export function drawFx(ctx: CanvasRenderingContext2D, dt: number) {
  if (!ps.length) return;
  const v = getView();
  ctx.fillStyle = '#f4f7ff';
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i];
    p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.1;
    if (p.y > p.floor) { p.y = p.floor; p.vy *= -0.25; p.vx *= p.shade ? 0.4 : 0.6; }
    if (p.life <= 0) { ps.splice(i, 1); continue; }
    ctx.globalAlpha = Math.min(1, p.life * 1.5);
    const sx = v.ox + p.x * v.scale, sy = v.oy + p.y * v.scale, r = Math.max(0.8, p.r * v.scale);
    if (p.shade) {
      ctx.fillStyle = '#aeb3dc'; ctx.beginPath(); ctx.arc(sx + r * 0.15, sy + r * 0.2, r, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#f7f8ff'; ctx.beginPath(); ctx.arc(sx - r * 0.1, sy - r * 0.1, r * 0.85, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#f4f7ff';
    } else { ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.283); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}
