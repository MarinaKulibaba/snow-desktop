import { GROUND, GROUND_TOP, SCENE_W, SCENE_H, LANE } from '../config';
import { getState } from '../../state/store';

// Snow lying on the square as a coarse height field.
//   d < 0.3  → cleared: the cobbled street shows through
//   d ~ 0.5  → thin powder over the painted snow
//   d > 1    → deep snow / drifts with a shaded edge
// It is rendered by upscaling a tiny bitmap, which gives soft natural edges for free.

export const CELL = 16;
export const GW = Math.ceil(SCENE_W / CELL);
export const GH = Math.ceil((SCENE_H - GROUND_TOP) / CELL);
export const depth = new Float32Array(GW * GH);

const RATE = [0, 0.004, 0.009, 0.02]; // depth per second for each snow level
const laneRow0 = Math.floor((LANE.y - LANE.half - GROUND_TOP) / CELL);
const laneRow1 = Math.ceil((LANE.y + LANE.half - GROUND_TOP) / CELL);

let dirty = true;
export const markDirty = () => { dirty = true; };
export const takeDirty = () => { const d = dirty; dirty = false; return d; };

const KEY = 'magical-village:ground-v2';
export function init(fresh = false) {
  let loaded = false;
  if (!fresh) try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const arr = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
      if (arr.length === depth.length) { arr.forEach((v, i) => (depth[i] = v / 80)); loaded = true; }
    }
  } catch { /* ignore */ }
  if (!loaded) {
    for (let r = 0; r < GH; r++)
      for (let c = 0; c < GW; c++) {
        const inLane = r >= laneRow0 && r <= laneRow1;
        depth[r * GW + c] = inLane ? 0.55 + Math.random() * 0.1 : 0.45 + Math.random() * 0.12;
      }
  }
  dirty = true;
}
export function save() {
  try {
    const arr = new Uint8Array(depth.length);
    depth.forEach((v, i) => (arr[i] = Math.min(255, Math.round(v * 80))));
    let s = '';
    arr.forEach((b) => (s += String.fromCharCode(b)));
    localStorage.setItem(KEY, btoa(s));
  } catch { /* ignore */ }
}

export const idx = (x: number, y: number) => {
  const c = Math.floor(x / CELL), r = Math.floor((y - GROUND_TOP) / CELL);
  return c < 0 || c >= GW || r < 0 || r >= GH ? -1 : r * GW + c;
};
export const at = (x: number, y: number) => { const i = idx(x, y); return i < 0 ? 0 : depth[i]; };

// natural accumulation while it snows
let acc = 0;
export function step(dt: number) {
  const rate = RATE[getState().snow];
  if (!rate) return;
  acc += dt;
  if (acc < 0.25) return;
  const k = rate * acc;
  acc = 0;
  for (let i = 0; i < depth.length; i++) {
    const v = depth[i];
    if (v < 1.25) depth[i] = v + k * (0.6 + Math.random() * 0.8);
  }
  dirty = true;
}

// remove snow in a disc, return how much was taken (used by the rolling ball)
export function take(x: number, y: number, r: number, amount: number) {
  let got = 0;
  const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL);
  const r0 = Math.floor((y - r * 0.5 - GROUND_TOP) / CELL), r1 = Math.floor((y + r * 0.5 - GROUND_TOP) / CELL);
  for (let rr = r0; rr <= r1; rr++)
    for (let cc = c0; cc <= c1; cc++) {
      if (cc < 0 || cc >= GW || rr < 0 || rr >= GH) continue;
      const i = rr * GW + cc, t = Math.min(depth[i], amount);
      depth[i] -= t; got += t;
    }
  if (got) dirty = true;
  return got;
}

export function add(x: number, y: number, r: number, amount: number) {
  const c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL);
  const r0 = Math.floor((y - r * 0.5 - GROUND_TOP) / CELL), r1 = Math.floor((y + r * 0.5 - GROUND_TOP) / CELL);
  for (let rr = r0; rr <= r1; rr++)
    for (let cc = c0; cc <= c1; cc++) {
      if (cc < 0 || cc >= GW || rr < 0 || rr >= GH) continue;
      const dx = (cc * CELL - x) / r, dy = (rr * CELL + GROUND_TOP - y) / (r * 0.5);
      const f = Math.max(0, 1 - dx * dx - dy * dy);
      depth[rr * GW + cc] = Math.min(2.6, depth[rr * GW + cc] + amount * f);
    }
  dirty = true;
}

export function laneMean() {
  let s = 0, n = 0;
  for (let r = laneRow0; r <= laneRow1; r++) for (let c = 8; c < GW - 8; c++) { s += depth[r * GW + c]; n++; }
  return s / n;
}

// ---------- rendering ----------
let cobble: HTMLCanvasElement | null = null;
let polyMask: HTMLCanvasElement | null = null;
const tinySnow = document.createElement('canvas');
const tinyClear = document.createElement('canvas');
const tinyShade = document.createElement('canvas');
[tinySnow, tinyClear, tinyShade].forEach((c) => { c.width = GW; c.height = GH; });

function makeCobble(w: number, h: number, s: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = '#5a6584';
  g.fillRect(0, 0, w, h);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < h; y += 13 * s) {
    const off = ((y / (13 * s)) % 2) * 11 * s;
    for (let x = -off; x < w; x += 22 * s) {
      const ww = (17 + rnd() * 6) * s, hh = (9 + rnd() * 3) * s;
      const l = 118 + rnd() * 22;
      g.fillStyle = `rgb(${l * 0.84},${l * 0.9},${l + 22})`;
      g.beginPath(); g.ellipse(x + ww / 2, y + hh / 2, ww / 2, hh / 2, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.beginPath(); g.ellipse(x + ww / 2, y + hh * 0.35, ww * 0.36, hh * 0.22, 0, 0, Math.PI * 2); g.fill();
      if (rnd() < 0.5) { g.fillStyle = 'rgba(235,242,255,0.7)'; g.fillRect(x + rnd() * ww, y + hh, 3 * s, 2 * s); }
    }
  }
  return c;
}

function makePolyMask(w: number, h: number, s: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.filter = `blur(${10 * s}px)`;
  g.fillStyle = '#000';
  g.beginPath();
  GROUND.forEach(([x, y], i) => (i ? g.lineTo(x * s, (y - GROUND_TOP) * s) : g.moveTo(x * s, (y - GROUND_TOP) * s)));
  g.closePath(); g.fill();
  return c;
}

export function draw(ctx: CanvasRenderingContext2D, w: number, h: number, s: number) {
  if (!cobble) cobble = makeCobble(w, h, s);
  if (!polyMask) polyMask = makePolyMask(w, h, s);
  const n = GW * GH;
  const sn = tinySnow.getContext('2d')!, cl = tinyClear.getContext('2d')!, sh = tinyShade.getContext('2d')!;
  const a = sn.createImageData(GW, GH), b = cl.createImageData(GW, GH), d2 = sh.createImageData(GW, GH);
  for (let i = 0; i < n; i++) {
    const v = depth[i], o = i * 4;
    // fresh snow: bright, slightly lavender like the painting
    a.data[o] = 238; a.data[o + 1] = 242; a.data[o + 2] = 255;
    a.data[o + 3] = Math.max(0, Math.min(1, (v - 0.28) / 0.72)) * 235;
    // cleared street
    b.data[o + 3] = Math.max(0, Math.min(1, (0.34 - v) / 0.26)) * 255;
    // shadow on the near side of drifts
    const up = i >= GW ? depth[i - GW] : v;
    sh.canvas; d2.data[o] = 60; d2.data[o + 1] = 70; d2.data[o + 2] = 120;
    d2.data[o + 3] = Math.max(0, Math.min(1, (up - v) * 0.9 + (v - 1.1) * 0.25)) * 150;
  }
  sn.putImageData(a, 0, 0); cl.putImageData(b, 0, 0); sh.putImageData(d2, 0, 0);

  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // 1. cobbles where the street is clear
  const soft = `blur(${CELL * s * 0.9}px)`;
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = soft;
  ctx.drawImage(tinyClear, 0, 0, w, h);
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(cobble, 0, 0);
  // a thin dusting of snow stays between the stones
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = 'rgba(214,224,248,0.28)';
  ctx.fillRect(0, 0, w, h);
  // 2. drift shading, then the snow itself
  ctx.globalCompositeOperation = 'source-over';
  ctx.filter = soft;
  ctx.drawImage(tinyShade, 0, CELL * s * 0.6, w, h);
  ctx.drawImage(tinySnow, 0, 0, w, h);
  ctx.filter = 'none';
  // 3. keep everything inside the walkable square
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(polyMask, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
}
