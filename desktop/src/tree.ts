import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import treeUrl from './tree.webp';
import lights from '../../src/scene/treeLights.json';
import { OrnamentSvg, TopperSvg } from '../../src/scene/tree/ornaments';
import type { World } from './world';
import { TREE, SCENE_W, SCENE_H } from '../../src/scene/config';

// A Christmas tree that stands on the Dock line or on top of any window.
// Ornaments are stored as fractions of the tree picture, so they stay put when it moves.

const IMG_W = 1249, IMG_H = 1820;
export const treeImg = new Image();
treeImg.src = treeUrl;

// branch mask from the picture's alpha, for hanging ornaments only on needles
let mask: { w: number; h: number; a: Uint8ClampedArray } | null = null;
treeImg.onload = () => {
  const w = 120, h = Math.round((120 * IMG_H) / IMG_W);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(treeImg, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  const a = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3];
  mask = { w, h, a };
};
export function onBranch(fx: number, fy: number) {
  if (fx < 0 || fx > 1 || fy < 0.06 || fy > 0.84) return false;
  if (!mask) return true;
  const x = Math.round(fx * (mask.w - 1)), y = Math.round(fy * (mask.h - 1));
  return mask.a[y * mask.w + x] > 150;
}

const ornCache = new Map<string, HTMLImageElement>();
export function ornImg(type: string, topper = false) {
  const k = (topper ? 't:' : '') + type;
  let img = ornCache.get(k);
  if (img) return img;
  const vb = topper ? '-70 -70 140 140' : '-34 -16 68 68';
  const markup = renderToStaticMarkup(
    createElement('svg', { xmlns: 'http://www.w3.org/2000/svg', width: 136, height: 136, viewBox: vb },
      createElement(topper ? TopperSvg : OrnamentSvg, { type })),
  );
  img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
  ornCache.set(k, img);
  return img;
}

export type Orn = { type: string; fx: number; fy: number };

export class Tree {
  on = true;
  key: string | null = null;
  rx = 0;
  x = 0; y = 0; vy = 0;
  h = 400;
  ornaments: Orn[] = [];
  topper = 'star';
  lightsOn = true;
  private bulbs = (lights as [number, number, number][]).map(([fx, fy], i) => ({ fx, fy, s: 1.5 + ((i * 0.37) % 1) * 2.5, p: i * 0.618 }));

  get w() { return (this.h * IMG_W) / IMG_H; }
  static homeX(W: number) { return Math.max(160, W * 0.13); }

  save() {
    try {
      localStorage.setItem('snow-desktop:tree', JSON.stringify({ on: this.on, x: this.x, ornaments: this.ornaments, topper: this.topper, lightsOn: this.lightsOn }));
    } catch { /* ignore */ }
  }
  load(W: number) {
    try {
      const d = JSON.parse(localStorage.getItem('snow-desktop:tree') || 'null');
      if (d) Object.assign(this, { on: d.on, ornaments: d.ornaments || [], topper: d.topper || 'star', lightsOn: d.lightsOn !== false });
    } catch { /* ignore */ }
    this.x = Tree.homeX(W);
    this.y = -this.h; this.vy = 0; this.key = null;
  }

  // where an ornament hangs on screen (its hook and the middle of its body)
  ornPos(o: Orn) {
    const W = this.w, H = this.h;
    const sz = 68 * (H / 1080) * 1.8 * 0.5;
    const hx = this.x - W / 2 + o.fx * W, hy = this.y - H + o.fy * H;
    return { hx, hy, cx: hx, cy: hy + sz * 0.3, r: sz * 0.42 };
  }
  ornAt(x: number, y: number) {
    for (let i = this.ornaments.length - 1; i >= 0; i--) {
      const p = this.ornPos(this.ornaments[i]);
      if (Math.hypot(x - p.cx, y - p.cy) < Math.max(9, p.r)) return i;
    }
    return -1;
  }
  removeOrn(i: number) { this.ornaments.splice(i, 1); this.save(); }

  hit(x: number, y: number) {
    if (!this.on) return false;
    const fy = (y - (this.y - this.h)) / this.h;
    if (fy < 0 || fy > 1) return false;
    return Math.abs(x - this.x) < this.w * (0.06 + fy * 0.42);
  }

  hang(type: string) {
    for (let k = 0; k < 300; k++) {
      const fy = 0.12 + Math.random() * 0.7;
      const fx = 0.5 + (Math.random() * 2 - 1) * (0.06 + fy * 0.4);
      if (!onBranch(fx, fy)) continue;
      if (this.ornaments.some((o) => Math.hypot((o.fx - fx) * this.w, (o.fy - fy) * this.h) < this.h * 0.05)) continue;
      this.ornaments.push({ type, fx, fy });
      this.save();
      return true;
    }
    return false;
  }

  // The tree stands in the middle of the village square painted on the wallpaper,
  // exactly where it stands in Magical Christmas Village (the wallpaper fills the screen like “cover”).
  step(_dt: number, w: World) {
    const sc = Math.max(w.W / SCENE_W, w.H / SCENE_H);
    const ox = (w.W - SCENE_W * sc) / 2, oy = (w.H - SCENE_H * sc) / 2;
    this.h = TREE.h * sc;
    this.x = ox + TREE.cx * sc;
    this.y = oy + TREE.baseY * sc;
    this.key = 'square';
  }

  draw(ctx: CanvasRenderingContext2D, now: number, w: World, tilt = 0) {
    if (!this.on || !treeImg.complete) return;
    const s = this.key ? w.surfs.get(this.key) : null;
    void s;
    const W = this.w, H = this.h, left = -W / 2, top = -H;
    ctx.save();
    ctx.translate(this.x, this.y);
    if (tilt) ctx.rotate((tilt * Math.PI) / 180);
    if (this.lightsOn) {
      const g = ctx.createRadialGradient(0, -H * 0.45, 0, 0, -H * 0.45, H * 0.6);
      g.addColorStop(0, `rgba(255,190,110,${0.18 + 0.05 * Math.sin(now * 0.0015)})`); g.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = g; ctx.fillRect(-H * 0.6, -H * 1.05, H * 1.2, H * 1.1);
    }
    if (!this.lightsOn) ctx.filter = 'brightness(0.62) saturate(0.85)';
    ctx.drawImage(treeImg, left, top, W, H);
    ctx.filter = 'none';
    if (this.lightsOn) {
      ctx.globalCompositeOperation = 'lighter';
      for (const b of this.bulbs) {
        const k = 0.5 + 0.5 * Math.sin(now * 0.001 * b.s + b.p);
        if (k < 0.35) continue;
        const x = left + b.fx * W, y = top + b.fy * H, r = 3.2;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
        g.addColorStop(0, `rgba(255,232,170,${0.8 * k})`); g.addColorStop(1, 'rgba(255,200,110,0)');
        ctx.fillStyle = g; ctx.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    const os = H / 1080 * 1.8; // ornaments sized like on the village tree
    for (const o of this.ornaments) {
      const img = ornImg(o.type);
      if (!img.complete) continue;
      const sz = 68 * os * 0.5;
      const sw = Math.sin(now * 0.0016 + o.fx * 20) * 0.06;
      ctx.save();
      ctx.translate(left + o.fx * W, top + o.fy * H);
      ctx.rotate(sw);
      ctx.drawImage(img, -sz / 2, -sz * 16 / 68, sz, sz);
      ctx.restore();
    }
    if (this.topper !== 'none') {
      const img = ornImg(this.topper, true);
      const sz = H * 0.2;
      if (img.complete) {
        const gl = ctx.createRadialGradient(0, top + H * 0.035, 0, 0, top + H * 0.035, sz);
        gl.addColorStop(0, `rgba(255,220,140,${this.lightsOn ? 0.45 : 0.12})`); gl.addColorStop(1, 'rgba(255,220,140,0)');
        ctx.fillStyle = gl; ctx.fillRect(-sz, top + H * 0.035 - sz, sz * 2, sz * 2);
        ctx.drawImage(img, -sz / 2, top + H * 0.035 - sz / 2, sz, sz);
      }
    }
    ctx.restore();
  }
}
