import { WINDOWS, SCENE_W, SCENE_H } from '../../src/scene/config';
import type { Rect } from './host';

// Things that belong to the village wallpaper itself: the lit windows of the houses
// (click to switch the light off/on) and garlands hung across the street.
// They live on a layer *behind* real windows: the app cuts the windows out of it.

// the wallpaper is shown like CSS background-size: cover (macOS “Fill Screen”)
function cover(W: number, H: number) {
  const s = Math.max(W / SCENE_W, H / SCENE_H);
  return { s, ox: (W - SCENE_W * s) / 2, oy: (H - SCENE_H * s) / 2 };
}

const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

export class Houses {
  enabled = true;
  off = new Set<string>(load<string[]>('snow-desktop:houses-off', []));
  hover: string | null = null;

  zones(W: number, H: number) {
    const c = cover(W, H);
    return WINDOWS.map((w) => ({ id: w.id, x: c.ox + w.x * c.s, y: c.oy + w.y * c.s, w: w.w * c.s, h: w.h * c.s }));
  }
  at(x: number, y: number, W: number, H: number, above: Rect[]) {
    if (!this.enabled) return null;
    if (above.some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)) return null;
    return this.zones(W, H).find((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h)?.id ?? null;
  }
  toggle(id: string) {
    if (this.off.has(id)) this.off.delete(id); else this.off.add(id);
    save('snow-desktop:houses-off', [...this.off]);
  }
  draw(ctx: CanvasRenderingContext2D, now: number, W: number, H: number) {
    if (!this.enabled) return;
    this.zones(W, H).forEach((z, i) => {
      const cx = z.x + z.w / 2, cy = z.y + z.h / 2, r = Math.max(z.w, z.h) * 0.75;
      if (this.off.has(z.id)) {
        // a dark room: cool shadow fading at the frame
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(z.w, z.h) * 0.62);
        g.addColorStop(0, 'rgba(18,20,36,.9)'); g.addColorStop(0.7, 'rgba(18,22,42,.82)'); g.addColorStop(1, 'rgba(18,22,42,0)');
        ctx.fillStyle = g; ctx.fillRect(z.x - z.w * 0.1, z.y - z.h * 0.1, z.w * 1.2, z.h * 1.2);
      } else {
        // candle-like flicker of the lit rooms
        const k = 0.5 + 0.5 * Math.sin(now * 0.0011 + i * 1.7) * Math.sin(now * 0.0037 + i);
        const hov = this.hover === z.id;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, `rgba(255,196,110,${hov ? 0.42 : 0.08 + 0.1 * k})`); g.addColorStop(1, 'rgba(255,170,80,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        if (hov) { ctx.strokeStyle = 'rgba(255,214,150,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(z.x - 2, z.y - 2, z.w + 4, z.h + 4, 4); ctx.stroke(); }
      }
    });
  }
}

// ---------- garlands ----------
export const GARLAND_COLORS: Record<string, { label: string; c: string[] }> = {
  warm: { label: 'Теплі', c: ['#ffd38a', '#ffc46b'] },
  multi: { label: 'Кольорові', c: ['#ff5a5a', '#ffd166', '#6fd3ff', '#8cff9e', '#ff8ad8'] },
  blue: { label: 'Крижані', c: ['#a6dcff', '#e8f6ff'] },
  red: { label: 'Червоно-золоті', c: ['#ff4d4d', '#ffc857'] },
};
type G = { a: [number, number]; b: [number, number]; color: string }; // ends as fractions of the screen

export class Garlands {
  list: G[] = load<G[]>('snow-desktop:garlands', [
    { a: [0.02, 0.33], b: [0.5, 0.42], color: 'multi' },
    { a: [0.5, 0.42], b: [0.98, 0.3], color: 'multi' },
  ]);
  color = 'multi';
  draft: { a: [number, number]; b: [number, number] } | null = null;

  private curve(a: [number, number], b: [number, number]) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const sag = 10 + len * 0.1;
    return { len, pt: (u: number): [number, number] => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + sag * 4 * u * (1 - u)] };
  }
  start(x: number, y: number) { this.draft = { a: [x, y], b: [x, y] }; }
  drag(x: number, y: number) { if (this.draft) this.draft.b = [x, y]; }
  finish(W: number, H: number) {
    const d = this.draft;
    this.draft = null;
    if (!d) return 'none';
    if (Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) < 25) {
      // a click: take down the strand under the cursor
      const i = this.list.findIndex((g) => {
        const { pt } = this.curve([g.a[0] * W, g.a[1] * H], [g.b[0] * W, g.b[1] * H]);
        for (let k = 0; k <= 30; k++) { const [x, y] = pt(k / 30); if (Math.hypot(x - d.a[0], y - 6 - d.a[1]) < 18) return true; }
        return false;
      });
      if (i >= 0) { this.list.splice(i, 1); save('snow-desktop:garlands', this.list); return 'removed'; }
      return 'none';
    }
    this.list.push({ a: [d.a[0] / W, d.a[1] / H], b: [d.b[0] / W, d.b[1] / H], color: this.color });
    if (this.list.length > 30) this.list.shift();
    save('snow-desktop:garlands', this.list);
    return 'added';
  }
  clear() { this.list = []; save('snow-desktop:garlands', this.list); }
  remove(i: number) { this.list.splice(i, 1); save('snow-desktop:garlands', this.list); }

  // nearest strand point under the cursor (for the delete badge)
  near(x: number, y: number, W: number, H: number) {
    let best: { i: number; x: number; y: number; d: number } | null = null;
    this.list.forEach((g, i) => {
      const { pt } = this.curve([g.a[0] * W, g.a[1] * H], [g.b[0] * W, g.b[1] * H]);
      for (let k = 0; k <= 40; k++) {
        const [px, py] = pt(k / 40);
        const d = Math.hypot(px - x, py + 6 - y);
        if (d < 16 && (!best || d < best.d)) best = { i, x: px, y: py, d };
      }
    });
    return best as { i: number; x: number; y: number; d: number } | null;
  }

  draw(ctx: CanvasRenderingContext2D, now: number, W: number, H: number) {
    const strands = this.list.map((g) => ({ a: [g.a[0] * W, g.a[1] * H] as [number, number], b: [g.b[0] * W, g.b[1] * H] as [number, number], color: g.color, ghost: false }));
    if (this.draft) strands.push({ ...this.draft, color: this.color, ghost: true });
    for (const s of strands) {
      const { len, pt } = this.curve(s.a, s.b);
      if (len < 20) continue;
      const cols = GARLAND_COLORS[s.color]?.c ?? GARLAND_COLORS.warm.c;
      ctx.globalAlpha = s.ghost ? 0.7 : 1;
      ctx.strokeStyle = '#1d1b24'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let k = 0; k <= 40; k++) { const [x, y] = pt(k / 40); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
      const n = Math.max(3, Math.round(len / 24));
      for (let k = 1; k < n; k++) {
        const [x, y] = pt(k / n), c = cols[k % cols.length];
        const tw = 0.55 + 0.45 * Math.sin(now * 0.0026 + k * 1.3);
        const g = ctx.createRadialGradient(x, y + 7, 0, x, y + 7, 14);
        g.addColorStop(0, hexA(c, 0.55 * tw)); g.addColorStop(1, hexA(c, 0));
        ctx.fillStyle = g; ctx.fillRect(x - 14, y - 7, 28, 28);
        ctx.fillStyle = '#2a2731'; ctx.fillRect(x - 2, y, 4, 3);
        ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y + 7, 3.2, 4.6, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.65)'; ctx.beginPath(); ctx.ellipse(x - 1, y + 5, 1, 1.5, 0, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
}

function hexA(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
