import type { DesktopInfo, Rect } from './host';

// The snow world on top of the real desktop.
// Every window top, desktop icon and the Dock line is a "surface" that can hold a pile of snow.
// Piles are height fields (one value per 4 px). Windows in front hide parts of the surfaces behind.

export const CELL = 4;
const G = 1500; // gravity, px/s²

export type Kind = 'win' | 'icon' | 'floor';
export type Surf = {
  key: string; kind: Kind;
  x0: number; x1: number; top: number;
  spans: [number, number][];       // visible parts of the top edge
  h: Float32Array;                 // snow height per cell, relative to x0
  max: number;
  vx: number; vy: number;          // how the window moved since the last update
};

type Flake = { x: number; y: number; r: number; v: number; a: number; d: number; ph: number; sw: number };
type Chunk = { x: number; y: number; vx: number; vy: number; r: number; amt: number; life: number };

const MAX: Record<Kind, number> = { win: 24, icon: 11, floor: 40 };

export class World {
  onGone?: (key: string, x: number, y: number) => void; // a window was closed or minimised
  W = 1; H = 1;
  surfs = new Map<string, Surf>();
  sorted: Surf[] = [];
  info: DesktopInfo = { windows: [], icons: [], floorY: 1 };
  flakes: Flake[] = [];
  chunks: Chunk[] = [];
  level = 2;
  wind = 0.15;
  mouse = { x: -999, y: -999, vx: 0, vy: 0, t: 0 };

  resize(w: number, h: number) {
    this.W = w; this.H = h;
    this.fillFlakes(true);
  }

  // ---------- surfaces from the desktop ----------
  setDesktop(d: DesktopInfo) {
    this.info = d;
    const seen = new Set<string>();
    const add = (key: string, kind: Kind, x0: number, x1: number, top: number, cover: Rect[]) => {
      x0 = Math.round(x0); x1 = Math.round(x1);
      if (x1 - x0 < 12) return;
      seen.add(key);
      let s = this.surfs.get(key);
      const n = Math.ceil((x1 - x0) / CELL) + 1;
      if (!s) {
        s = { key, kind, x0, x1, top, spans: [], h: new Float32Array(n), max: MAX[kind], vx: 0, vy: 0 };
        this.surfs.set(key, s);
      } else {
        s.vx = x0 - s.x0; s.vy = top - s.top;
        if (s.h.length !== n) {
          // resized: keep the snow that still fits, the rest falls off
          const old = s.h;
          s.h = new Float32Array(n);
          s.h.set(old.subarray(0, Math.min(n, old.length)));
          for (let i = n; i < old.length; i++) if (old[i] > 1) this.chunk(x0 + i * CELL, top - old[i], 0, 0, old[i]);
        }
        s.x0 = x0; s.x1 = x1; s.top = top;
        // a window yanked quickly shakes part of its snow off
        if (kind === 'win' && Math.hypot(s.vx, s.vy) > 22) this.shake(s, 0.45, s.vx * 4, s.vy * 4);
      }
      s.spans = visibleSpans(x0, x1, top, cover);
    };

    d.windows.forEach((w, i) => add('w:' + w.id, 'win', w.x + 6, w.x + w.w - 6, w.y, d.windows.slice(0, i)));
    d.icons.forEach((ic) => add('i:' + ic.id, 'icon', ic.x + ic.w * 0.08, ic.x + ic.w * 0.92, ic.y + ic.h * 0.08, d.windows));
    if (d.dock) add('dock', 'win', d.dock.x + 10, d.dock.x + d.dock.w - 10, d.dock.y + 2, []);
    add('floor', 'floor', -8, this.W + 8, d.floorY, d.windows);

    // closed or minimised windows drop everything they held
    for (const [k, s] of this.surfs) {
      if (seen.has(k)) continue;
      this.shake(s, 1, 0, 60);
      if (k.startsWith('w:')) this.onGone?.(k, (s.x0 + s.x1) / 2, s.top);
      this.surfs.delete(k);
    }
    this.sorted = [...this.surfs.values()].sort((a, b) => a.top - b.top);
  }

  // ---------- helpers ----------
  heightAt(s: Surf, x: number) {
    const i = Math.round((x - s.x0) / CELL);
    return i < 0 || i >= s.h.length ? 0 : s.h[i];
  }
  visible(s: Surf, x: number) {
    for (const [a, b] of s.spans) if (x >= a && x <= b) return true;
    return false;
  }
  // first surface crossed when something falls from y0 to y1 at x
  landing(x: number, y0: number, y1: number, withPile = true) {
    for (const s of this.sorted) {
      if (x < s.x0 || x > s.x1) continue;
      const top = s.top - (withPile ? this.heightAt(s, x) : 0);
      if (y0 <= top && y1 >= top && this.visible(s, x)) return s;
    }
    return null;
  }
  surfaceUnder(x: number, y: number) {
    let best: Surf | null = null;
    for (const s of this.sorted) if (x >= s.x0 && x <= s.x1 && s.top >= y - 2 && this.visible(s, x) && (!best || s.top < best.top)) best = s;
    return best;
  }
  deposit(s: Surf, x: number, amt: number, spread = 1) {
    const c = Math.round((x - s.x0) / CELL);
    for (let k = -spread; k <= spread; k++) {
      const i = c + k;
      if (i >= 0 && i < s.h.length) s.h[i] += amt / (2 * spread + 1);
    }
  }
  take(s: Surf, x: number, r: number, amount = Infinity) {
    let got = 0;
    const c0 = Math.floor((x - r - s.x0) / CELL), c1 = Math.ceil((x + r - s.x0) / CELL);
    for (let i = Math.max(0, c0); i <= Math.min(s.h.length - 1, c1); i++) {
      const t = Math.min(s.h[i], amount);
      s.h[i] -= t; got += t;
    }
    return got;
  }
  chunk(x: number, y: number, vx: number, vy: number, amt: number) {
    if (this.chunks.length > 1400) return;
    this.chunks.push({ x, y, vx: vx + (Math.random() - 0.5) * 60, vy: vy - Math.random() * 60, r: 1.2 + Math.min(4, amt * 0.5), amt, life: 6 });
  }
  shake(s: Surf, frac: number, vx: number, vy: number) {
    for (let i = 0; i < s.h.length; i++) {
      const t = s.h[i] * frac;
      if (t < 0.3) continue;
      s.h[i] -= t;
      if (i % 2 === 0 || t > 2) this.chunk(s.x0 + i * CELL, s.top - t, vx, Math.min(vy, 0) - 40, t * (i % 2 === 0 ? 2 : 1));
    }
  }
  shakeAll() { for (const s of this.surfs.values()) if (s.kind !== 'floor') this.shake(s, 1, 0, -80); }
  clearAll() { for (const s of this.surfs.values()) s.h.fill(0); this.chunks.length = 0; }

  // ---------- falling snow ----------
  fillFlakes(any: boolean) {
    const want = Math.round([0, 70, 160, 380][this.level] * (this.W * this.H) / (1440 * 900));
    while (this.flakes.length < want) this.flakes.push(this.flake(any));
    if (this.flakes.length > want) this.flakes.length = want;
  }
  flake(any: boolean): Flake {
    const d = Math.random();
    return { x: Math.random() * this.W, y: any ? Math.random() * this.H : -10, r: 0.6 + d * d * 2.6, v: 18 + d * 52, a: 0.4 + d * 0.55, d, ph: Math.random() * 6.3, sw: 6 + d * 18 };
  }

  step(dt: number, t: number) {
    const gust = Math.sin(t * 0.21) * 0.6 + Math.sin(t * 0.07) * 0.4;
    const m = this.mouse;
    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i];
      const py = f.y;
      f.y += f.v * dt;
      f.x += ((this.wind * 40 + gust * 10) * (0.3 + f.d) + Math.sin(t * 0.8 + f.ph) * f.sw * 0.5) * dt;
      const dx = f.x - m.x, dy = f.y - m.y, d2 = dx * dx + dy * dy;
      if (d2 < 3600) { const d = Math.sqrt(d2) || 1; f.x += (dx / d) * (60 - d) * 2.5 * dt; f.y += (dy / d) * (60 - d) * 1.5 * dt; }
      if (f.x < -10) f.x += this.W + 20; else if (f.x > this.W + 10) f.x -= this.W + 20;
      // nearer flakes settle on whatever they hit
      if (f.d > 0.35) {
        const s = this.landing(f.x, py, f.y);
        if (s) { this.deposit(s, f.x, f.r * 0.55); this.flakes[i] = this.flake(false); continue; }
      }
      if (f.y > this.H + 10) this.flakes[i] = this.flake(false);
    }

    // chunks of snow falling from windows
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i];
      const py = c.y;
      c.vy += G * dt; c.vx *= 1 - dt * 1.2;
      c.x += c.vx * dt; c.y += c.vy * dt; c.life -= dt;
      if (c.vy > 0) {
        const s = this.landing(c.x, py, c.y);
        if (s) { this.deposit(s, c.x, c.amt * 0.9, 2); this.chunks.splice(i, 1); continue; }
      }
      if (c.y > this.H + 20 || c.life <= 0) this.chunks.splice(i, 1);
    }

    // the cursor sweeps snow off when it moves fast through a pile
    const speed = Math.hypot(m.vx, m.vy);
    if (speed > 700 && performance.now() - m.t < 80) {
      for (const s of this.sorted) {
        if (m.x < s.x0 || m.x > s.x1 || !this.visible(s, m.x)) continue;
        const h = this.heightAt(s, m.x);
        if (h > 1 && m.y > s.top - h - 6 && m.y < s.top + 3) {
          const c0 = Math.round((m.x - 10 - s.x0) / CELL), c1 = Math.round((m.x + 10 - s.x0) / CELL);
          for (let k = Math.max(0, c0); k <= Math.min(s.h.length - 1, c1); k++) {
            const tk = s.h[k] * 0.8;
            if (tk < 0.4) continue;
            s.h[k] -= tk;
            this.chunk(s.x0 + k * CELL, s.top - tk, m.vx * 0.5, Math.min(-120, m.vy * 0.4), tk);
          }
        }
      }
    }
  }

  // piles settle like sand; snow at the end of a window slides off
  relax() {
    for (const s of this.surfs.values()) {
      const h = s.h, n = h.length;
      const rep = s.kind === 'floor' ? 2.2 : 1.7;
      for (let i = 0; i < n - 1; i++) {
        const d = h[i] - h[i + 1];
        if (d > rep) { const m = (d - rep) * 0.3; h[i] -= m; h[i + 1] += m; }
        else if (d < -rep) { const m = (-d - rep) * 0.3; h[i + 1] -= m; h[i] += m; }
      }
      for (let i = 0; i < n; i++) if (h[i] > s.max) { const e = h[i] - s.max; h[i] = s.max; if (i > 0) h[i - 1] += e / 2; if (i < n - 1) h[i + 1] += e / 2; }
      if (s.kind !== 'floor') {
        for (const [i, dir] of [[0, -1], [n - 1, 1]] as const) {
          if (h[i] > 2.4) {
            const t = h[i] - 1.6;
            h[i] -= t;
            this.chunk(s.x0 + i * CELL + dir * 4, s.top - t, dir * 50, -30, t);
          }
        }
      }
    }
  }

  // ---------- drawing ----------
  drawPiles(ctx: CanvasRenderingContext2D) {
    for (const s of this.surfs.values()) {
      for (const [a, b] of s.spans) {
        const i0 = Math.max(0, Math.floor((a - s.x0) / CELL)), i1 = Math.min(s.h.length - 1, Math.ceil((b - s.x0) / CELL));
        let mx = 0;
        for (let i = i0; i <= i1; i++) mx = Math.max(mx, s.h[i]);
        if (mx < 0.6) continue;
        ctx.beginPath();
        ctx.moveTo(a, s.top + 1);
        for (let i = i0; i <= i1; i++) {
          const x = Math.min(b, Math.max(a, s.x0 + i * CELL));
          ctx.lineTo(x, s.top + 1 - s.h[i]);
        }
        ctx.lineTo(b, s.top + 1);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, s.top - mx, 0, s.top + 1);
        g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d8dff5');
        ctx.fillStyle = g;
        ctx.shadowColor = 'rgba(20,30,70,.25)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
        ctx.fill();
        ctx.shadowColor = 'transparent';
      }
    }
  }

  drawSnow(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = '#fff';
    for (const f of this.flakes) {
      ctx.globalAlpha = f.a;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f3f6ff';
    for (const c of this.chunks) { ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 6.283); ctx.fill(); }
  }
}

// parts of [x0,x1] at height y that no window in front covers
export function visibleSpans(x0: number, x1: number, y: number, cover: Rect[]): [number, number][] {
  let spans: [number, number][] = [[x0, x1]];
  for (const c of cover) {
    if (y < c.y - 1 || y > c.y + c.h) continue;
    const a = c.x, b = c.x + c.w;
    const next: [number, number][] = [];
    for (const [s, e] of spans) {
      if (b <= s || a >= e) { next.push([s, e]); continue; }
      if (a > s) next.push([s, a]);
      if (b < e) next.push([b, e]);
    }
    spans = next;
    if (!spans.length) break;
  }
  return spans;
}
