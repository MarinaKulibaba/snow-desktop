import { useEffect, useRef } from 'react';
import { setUi, useUi } from '../state/ui';
import { getState } from '../state/store';
import { onTick } from '../engine/loop';
import { toScene, getView } from '../scene/view';
import { depthScale, TREE } from '../scene/config';
import { stack } from '../scene/snowmen/parts';
import { hitSnowman } from '../scene/snowmen/Snowmen';
import { TREE_LEFT, TREE_W, TREE_TOP } from '../scene/tree/drag';
import { spray } from '../scene/fx';
import { sfx } from '../audio/ambient';

// A wooden slingshot at the bottom of the screen. Pull the snowball back with the mouse,
// aim with the dotted arc, let go. The ball flies away from the camera (it shrinks),
// and if it meets a snowman, that ball of the snowman breaks off.

type Shot = { x: number; y: number; vx: number; vy: number; t: number; r: number };

export function Slingshot() {
  const mode = useUi((u) => u.mode);
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (mode !== 'sling') return;
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    let W = 0, H = 0, dpr = 1;
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    addEventListener('resize', resize);

    const fork = () => {
      const s = Math.min(H * 0.22, 220);
      return { x: W / 2, y: H - s * 0.62, s, gap: s * 0.36 };
    };
    let pull: { x: number; y: number } | null = null;
    const shots: Shot[] = [];
    const G = () => H * 1.5;
    const K = () => 9.5;
    const maxPull = () => fork().s * 0.9;

    const clampPull = (px: number, py: number) => {
      const f = fork();
      let dx = px - f.x, dy = py - f.y;
      const len = Math.hypot(dx, dy), m = maxPull();
      if (len > m) { dx *= m / len; dy *= m / len; }
      return { x: f.x + dx, y: f.y + dy };
    };

    const down = (e: PointerEvent) => {
      if ((e.target as Element) !== cv) return;
      cv.setPointerCapture(e.pointerId);
      pull = clampPull(e.clientX, e.clientY);
      sfx('click');
    };
    const move = (e: PointerEvent) => { if (pull) pull = clampPull(e.clientX, e.clientY); };
    const up = () => {
      if (!pull) return;
      const f = fork();
      const vx = (f.x - pull.x) * K(), vy = (f.y - pull.y) * K();
      if (Math.hypot(vx, vy) > 200) {
        shots.push({ x: pull.x, y: pull.y, vx, vy, t: 0, r: f.s * 0.11 });
        sfx('pop');
      }
      pull = null;
    };
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);

    const ballR = (s: Shot) => s.r * Math.max(0.25, 1 - s.t * 0.55);

    const collide = (s: Shot) => {
      const v = getView();
      const p = toScene(s.x, s.y);
      const rs = ballR(s) / v.scale;
      // snowmen: check every ball, the nearest to the camera first
      const men = [...getState().snowmen].sort((a, b) => b.y - a.y);
      for (const m of men) {
        const k = depthScale(m.y);
        const P = stack(m.balls);
        for (let i = P.length - 1; i >= 0; i--) {
          const cx = m.x, cy = m.y + P[i].y * k;
          if (Math.hypot(p.x - cx, p.y - cy) < P[i].r * k + rs) {
            hitSnowman(m.id, i, Math.sign(s.vx) || 1);
            return true;
          }
        }
      }
      // the tree: a puff of snow falls off the branches
      const fx = (p.x - TREE_LEFT) / TREE_W, fy = (p.y - TREE_TOP) / TREE.h;
      if (s.t > 0.35 && fy > 0.05 && fy < 0.95 && Math.abs(fx - 0.5) < 0.08 + fy * 0.42) {
        spray(p.x, p.y, 26, { r: 6, up: 120, spread: 80 });
        sfx('on');
        return true;
      }
      return false;
    };

    const off = onTick((dt, t) => {
      ctx.clearRect(0, 0, W, H);
      const f = fork();

      // trajectory preview
      if (pull) {
        const vx = (f.x - pull.x) * K(), vy = (f.y - pull.y) * K();
        let x = pull.x, y = pull.y, wvx = vx, wvy = vy;
        ctx.fillStyle = 'rgba(255,240,210,.85)';
        for (let i = 0; i < 26; i++) {
          for (let j = 0; j < 3; j++) { x += wvx * 0.016; y += wvy * 0.016; wvy += G() * 0.016; }
          if (y > H) break;
          ctx.globalAlpha = 0.85 * (1 - i / 26);
          ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, f.s * 0.022 * (1 - i / 40)), 0, 6.283); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      // back band → ball → front band, drawn around the wooden fork
      const tipL = { x: f.x - f.gap, y: f.y - f.s * 0.05 };
      const tipR = { x: f.x + f.gap, y: f.y - f.s * 0.05 };
      const ball = pull ?? { x: f.x, y: f.y + f.s * 0.02 + Math.sin(t * 2) * 1.5 };
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#6b1d22';
      ctx.lineWidth = f.s * 0.045;
      ctx.beginPath(); ctx.moveTo(tipR.x, tipR.y); ctx.lineTo(ball.x, ball.y); ctx.stroke();
      drawFork(ctx, f);
      // leather pouch + snowball
      ctx.fillStyle = '#4a2c1c';
      ctx.beginPath(); ctx.ellipse(ball.x, ball.y + f.s * 0.03, f.s * 0.14, f.s * 0.08, 0, 0, 6.283); ctx.fill();
      snowball(ctx, ball.x, ball.y - f.s * 0.02, f.s * 0.11);
      ctx.strokeStyle = '#8a2a2e';
      ctx.lineWidth = f.s * 0.045;
      ctx.beginPath(); ctx.moveTo(tipL.x, tipL.y); ctx.lineTo(ball.x, ball.y); ctx.stroke();

      // flying snowballs
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i];
        s.t += dt;
        s.x += s.vx * dt; s.y += s.vy * dt; s.vy += G() * dt;
        s.vx *= 1 - dt * 0.35; // flying into the distance
        const r = ballR(s);
        let gone = s.y > H + 40 || s.x < -60 || s.x > W + 60 || s.t > 3.2;
        if (!gone && s.t > 0.08 && collide(s)) gone = true;
        // lands in the snow when it comes back down far away
        if (!gone && s.vy > 0 && s.t > 0.5) {
          const p = toScene(s.x, s.y);
          if (p.y > 1600 && p.y < 1975 && s.t > 0.9) { spray(p.x, p.y, 12, { r: 5, up: 120 }); gone = true; }
        }
        if (gone) { shots.splice(i, 1); continue; }
        ctx.fillStyle = 'rgba(20,30,70,.25)';
        snowball(ctx, s.x, s.y, r);
      }
    });

    return () => {
      off();
      removeEventListener('resize', resize);
      cv.removeEventListener('pointerdown', down);
      cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', up);
      cv.removeEventListener('pointercancel', up);
    };
  }, [mode]);

  if (mode !== 'sling') return null;
  return (
    <>
      <canvas ref={ref} className="sling" aria-label="Рогатка: потягни сніжку назад і відпусти" />
      <div className="toolbar toolbar--sling">
        <span className="toolbar__hint">Потягни сніжку на рогатці назад і відпусти. Влучання розбиває сніговика</span>
        <div className="toolbar__row">
          <button type="button" className="btn btn--accent" onClick={() => setUi({ mode: 'play' })}>Готово</button>
        </div>
      </div>
    </>
  );
}

function snowball(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#e6ebfb'); g.addColorStop(1, '#a9b2de');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
}

function drawFork(ctx: CanvasRenderingContext2D, f: { x: number; y: number; s: number; gap: number }) {
  const { x, y, s, gap } = f;
  const wood = ctx.createLinearGradient(x - gap, 0, x + gap, 0);
  wood.addColorStop(0, '#5a3420'); wood.addColorStop(0.5, '#9a6337'); wood.addColorStop(1, '#5a3420');
  ctx.strokeStyle = wood;
  ctx.lineCap = 'round';
  ctx.lineWidth = s * 0.11;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.7);                              // handle (runs off the screen edge)
  ctx.lineTo(x, y + s * 0.28);
  ctx.quadraticCurveTo(x - gap * 0.2, y + s * 0.12, x - gap, y - s * 0.05);
  ctx.moveTo(x, y + s * 0.28);
  ctx.quadraticCurveTo(x + gap * 0.2, y + s * 0.12, x + gap, y - s * 0.05);
  ctx.stroke();
  // red wrap on the grip and snow caps on the tips
  ctx.strokeStyle = '#8e1f2f';
  ctx.lineWidth = s * 0.12;
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.42); ctx.lineTo(x, y + s * 0.56); ctx.stroke();
  ctx.fillStyle = '#f3f6ff';
  [-1, 1].forEach((k) => { ctx.beginPath(); ctx.ellipse(x + k * gap, y - s * 0.09, s * 0.06, s * 0.035, 0, 0, 6.283); ctx.fill(); });
}
