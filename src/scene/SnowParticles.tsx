import { useEffect, useRef } from 'react';
import { getState, subscribe } from '../state/store';
import { isLite, onLiteChange } from '../state/perf';
import { drawFx } from './fx';

// Snowfall in screen space, split into two canvases so the tree can sit between them:
//  back  — tiny, slow, soft flakes far away (drawn behind the tree)
//  front — medium flakes + a few big out-of-focus flakes close to the camera
// Flakes drift away from the cursor. The loop stops while the tab is hidden.

type Layer = 'back' | 'front';

type Flake = {
  x: number; y: number; z: number;   // z: 0 far … 1 near
  r: number; vy: number; sway: number; ph: number; sp: number; a: number; s: number;
};

// flakes per 1920×1080 for each snow level (off, light, medium, blizzard)
const DENSITY: Record<Layer, number[]> = {
  back: [0, 180, 420, 950],
  front: [0, 55, 130, 320],
};

// Pre-rendered soft discs: drawImage is far cheaper than a gradient per flake.
function makeSprite(blur: number) {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(Math.max(0.05, 0.55 - blur), 'rgba(240,246,255,0.9)');
  grad.addColorStop(1, 'rgba(230,240,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

export function SnowParticles({ layer }: { layer: Layer }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    const sharp = makeSprite(0.15);
    const soft = makeSprite(0.5);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

    let W = 0, H = 0, dpr = 1;
    let flakes: Flake[] = [];
    const mouse = { x: -9999, y: -9999, vx: 0, vy: 0 };

    const make = (anyY: boolean): Flake => {
      // back layer: z 0..0.45, front layer: z 0.45..1
      const z = layer === 'back' ? Math.random() * 0.45 : 0.45 + Math.random() * 0.55;
      const big = layer === 'front' && Math.random() < 0.08; // bokeh flakes near the lens
      const r = big ? 6 + Math.random() * 9 : 0.5 + z * z * 3.4;
      return {
        x: Math.random() * W,
        y: anyY ? Math.random() * H : -20 - Math.random() * 40,
        z,
        r,
        vy: (big ? 70 : 14 + z * 62) * (0.8 + Math.random() * 0.4),
        sway: 8 + z * 26,
        ph: Math.random() * Math.PI * 2,
        sp: 0.4 + Math.random() * 0.9,
        a: big ? 0.28 + Math.random() * 0.2 : 0.35 + z * 0.6,
        s: big ? 2 : z > 0.8 ? 1 : 0,
      };
    };

    const target = () => {
      const lvl = getState().snow;
      return Math.round((DENSITY[layer][lvl] * (W * H) * (isLite() ? 0.55 : 1)) / (1920 * 1080));
    };

    const resize = () => {
      dpr = isLite() ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = target();
      while (flakes.length < n) flakes.push(make(true));
      flakes.length = n;
    };

    const onMove = (e: PointerEvent) => {
      mouse.vx = e.clientX - mouse.x;
      mouse.vy = e.clientY - mouse.y;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const onLeave = () => { mouse.x = mouse.y = -9999; };

    // intensity changes: grow or shrink gently instead of popping
    let want = 0;
    const unsub = subscribe(() => { want = target(); });
    const unLite = onLiteChange(() => { resize(); want = target(); });

    let raf = 0;
    let last = performance.now();
    let running = false;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const t = now / 1000;
      const wind = getState().wind;

      if (flakes.length < want) for (let k = 0; k < 6 && flakes.length < want; k++) flakes.push(make(false));

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#eef4ff';
      const gust = Math.sin(t * 0.21) * 0.6 + Math.sin(t * 0.07) * 0.4;
      const R = 110;

      for (let i = flakes.length - 1; i >= 0; i--) {
        const f = flakes[i];
        const speed = reduce ? 0.35 : 1;
        f.y += f.vy * dt * speed;
        f.x += ((wind * 60 + gust * 14) * (0.3 + f.z) + Math.sin(t * f.sp + f.ph) * f.sway * 0.5) * dt * speed;

        // cursor: flakes are pushed outward and pick up some of the cursor's motion
        const dx = f.x - mouse.x, dy = f.y - mouse.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < R * R) {
          const d = Math.sqrt(d2) || 1;
          const k = (1 - d / R) * (0.6 + f.z);
          f.x += (dx / d) * k * 160 * dt + mouse.vx * k * 0.08;
          f.y += (dy / d) * k * 120 * dt + mouse.vy * k * 0.05;
        }

        if (f.y > H + 30) {
          if (flakes.length > want) { flakes.splice(i, 1); continue; }
          flakes[i] = make(false);
          continue;
        }
        if (f.x > W + 30) f.x -= W + 60;
        else if (f.x < -30) f.x += W + 60;

        ctx.globalAlpha = f.a;
        if (f.r < 1.1) {
          ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);   // far specks: a square is enough
        } else {
          const size = f.r * (f.s === 2 ? 2.6 : 2.2);
          ctx.drawImage(f.s === 2 || f.z < 0.15 ? soft : sharp, f.x - size / 2, f.y - size / 2, size, size);
        }
      }
      ctx.globalAlpha = 1;
      if (layer === 'front') drawFx(ctx, dt);
      mouse.vx *= 0.8;
      mouse.vy *= 0.8;
    };

    const start = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };
    const onVis = () => (document.hidden ? stop() : start());

    resize();
    want = flakes.length;
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    document.addEventListener('visibilitychange', onVis);
    if (!document.hidden) start();

    return () => {
      stop();
      unsub();
      unLite();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [layer]);

  return <canvas ref={ref} className={`snow snow--${layer}`} aria-hidden />;
}
