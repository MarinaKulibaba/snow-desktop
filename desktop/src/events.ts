import { CELL, type World } from './world';
import type { Game, Man } from './game';
import { stack } from '../../src/scene/snowmen/parts';
import { sfx } from '../../src/audio/ambient';
import { Car, drawGift, type Drop } from './car';
import { Cat, type CatEnv } from './cat';

// Little things that happen on their own in the village:
//  • a little flying Christmas car glides over the rooftops, hovers, opens its door and flies off,
//  • a curious cat lives along the bottom of the screen and gets up to things,
//  • a lumberjack walks in, chops down a small fir on the snow and drags it away,
//  • snowmen standing near each other have snowball fights.

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

type Chip = { x: number; y: number; vx: number; vy: number; t: number; rot: number; star?: boolean };
type Ball = { x: number; y: number; vx: number; vy: number; t: number; from: string; to: string };

type Lumber = {
  phase: 'grow' | 'walk' | 'chop' | 'fall' | 'rest' | 'cheer' | 'drag';
  t: number; treeX: number; x: number; dir: 1 | -1; fd: 1 | -1; ang: number; angV: number; hits: number; swing: number; h: number;
};

export class Events {
  auto = true;           // the car and the yeti come by themselves
  fights = true;         // snowmen throw snowballs at each other
  carOn = true; yetiOn = true;
  car: Car | null = null;
  cat: Cat | null = null;
  gifts: { id: number; x: number; y: number; open: number; cat: boolean; color: string; life: number }[] = [];
  baubles: { x: number; y: number; vx: number; vy: number; color: string; life: number }[] = [];
  private falling: Drop[] = [];
  private giftId = 0;
  lumber: Lumber | null = null;
  private chips: Chip[] = [];
  private balls: Ball[] = [];
  private carT = rnd(25, 40);
  private lumberT = rnd(40, 60);
  private fightT = rnd(3, 6);

  constructor(private w: World, private g: Game) {}

  // ---------- triggers ----------
  startCar() {
    if (this.car) return;
    // hover somewhere the sky isn't covered by a window, above free snow (not the Dock or the panel)
    const W = this.w.W, H = this.w.H, env = this.catEnv();
    let best: { x: number; y: number } | undefined;
    for (let i = 0; i < 60 && !best; i++) {
      const x = W * rnd(0.15, 0.75), y = H * rnd(0.2, 0.34);
      const covered = this.w.info.windows.some((v) => x > v.x - 70 && x < v.x + v.w + 70 && y > v.y - 50 && y < v.y + v.h + 40);
      if (!covered && env.freeX(x)) best = { x, y };
    }
    if (!best) for (let i = 0; i < 40 && !best; i++) { const x = W * rnd(0.15, 0.75); if (env.freeX(x)) best = { x, y: H * rnd(0.2, 0.3) }; }
    this.car = new Car(W, H, (d) => this.falling.push(d), best);
    sfx('on');
  }
  get catOn() { return this.cat ? this.cat.enabled : true; }
  set catOn(b: boolean) { this.ensureCat(); if (this.cat) this.cat.enabled = b; }
  set calm(b: boolean) { this.ensureCat(); if (this.cat) this.cat.calm = b; }
  private ensureCat() { if (!this.cat && this.w.surfs.get('floor')) this.cat = new Cat(this.catEnv()); }
  private unit() { return Math.max(0.8, Math.min(1.6, this.w.H / 900)) * 1.7; }

  catEnv(): CatEnv {
    const W = this.w.W, H = this.w.H, dock = this.w.info.dock, k = this.scale();
    return {
      W, H, k,
      floor: (x) => this.ground(x),
      winTop: (id, x) => {
        const s = this.w.surfs.get('w:' + id); if (!s || !this.w.info.windows.some((v) => v.id === id)) return null;
        const i = Math.max(0, Math.min(s.h.length - 1, Math.round((x - s.x0) / CELL)));
        return s.top - s.h[i] * 0.7;
      },
      windows: this.w.info.windows,
      mouse: this.w.mouse,
      tree: this.g.tree.on ? { x: this.g.tree.x, y: this.g.tree.y, h: this.g.tree.h } : null,
      men: this.g.men.filter((m) => m.key).map((m) => ({ id: m.id, x: m.x, y: m.y, h: m.balls.reduce((a, r) => a + r * 1.8, 0), floor: m.key === 'floor' })),
      gifts: this.gifts,
      baubles: this.baubles,
      freeX: (x) => !(dock && x > dock.x - 40 && x < dock.x + dock.w + 40) && x < W - 470 && !(this.lumber && Math.abs(x - this.lumber.treeX) < 90),
      sfx: (kind) => sfx(kind),
    };
  }
  startLumber() {
    if (this.lumber) return;
    const s = this.w.surfs.get('floor'); if (!s) return;
    const W = this.w.W, dock = this.w.info.dock;
    for (let k = 0; k < 40; k++) {
      const x = rnd(90, W - 90);
      if (dock && x > dock.x - 90 && x < dock.x + dock.w + 90) continue;
      if (x > W - 480) continue; // the control panel sits in the bottom-right corner
      if (!this.w.visible(s, x) || !this.w.visible(s, x - 60) || !this.w.visible(s, x + 60)) continue;
      if (this.g.men.some((m) => m.key === 'floor' && Math.abs(m.x - x) < 130)) continue;
      const dir: 1 | -1 = x < W / 2 ? 1 : -1;
      this.lumber = { phase: 'grow', t: 0, treeX: x, x: dir === 1 ? -40 : W + 40, dir, fd: dir, ang: 0, angV: 0, hits: 0, swing: 0, h: 0 };
      return;
    }
  }

  private ground(x: number) {
    const s = this.w.surfs.get('floor');
    if (!s) return this.w.H;
    const i = Math.max(0, Math.min(s.h.length - 1, Math.round((x - s.x0) / CELL)));
    return s.top - s.h[i] * 0.7;
  }

  // ---------- step ----------
  step(dt: number) {
    if (this.auto) {
      if (this.carOn) { this.carT -= dt; if (this.carT <= 0) { this.carT = rnd(80, 160); this.startCar(); } }
      if (this.yetiOn) { this.lumberT -= dt; if (this.lumberT <= 0) { this.lumberT = rnd(90, 170); this.startLumber(); } }
    }
    if (this.car && !this.car.step(dt, this.unit())) this.car = null;

    // things falling out of the car: presents stay in the snow, baubles bounce and roll
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const d = this.falling[i]; d.vy += 700 * dt; d.y += d.vy * dt;
      const gy = this.ground(d.x);
      if (d.y >= gy) {
        this.falling.splice(i, 1);
        if (d.kind === 'gift') { this.gifts.push({ id: ++this.giftId, x: d.x, y: gy, open: 0, cat: false, color: d.color, life: 150 }); sfx('pop'); for (let n = 0; n < 10; n++) this.w.chunk(d.x, gy - 4, rnd(-90, 90), -rnd(40, 140), 1.6); }
        else this.baubles.push({ x: d.x, y: gy, vx: rnd(-50, 50), vy: -120, color: d.color, life: 30 });
      }
    }
    for (let i = this.gifts.length - 1; i >= 0; i--) { const g = this.gifts[i]; g.y = this.ground(g.x); if (!g.cat) g.life -= dt; if (g.life <= 0) this.gifts.splice(i, 1); }
    for (let i = this.baubles.length - 1; i >= 0; i--) {
      const b = this.baubles[i]; b.life -= dt;
      const gy = this.ground(b.x);
      b.vy += 900 * dt; b.y += b.vy * dt; if (b.y >= gy) { b.y = gy; b.vy = Math.abs(b.vy) > 80 ? -b.vy * 0.4 : 0; }
      b.x += b.vx * dt; b.vx *= Math.pow(0.35, dt);
      if (b.life <= 0) this.baubles.splice(i, 1);
    }
    this.ensureCat();
    if (this.cat) this.cat.step(dt, this.catEnv());

    this.stepLumber(dt);
    this.stepFight(dt);

    for (let i = this.chips.length - 1; i >= 0; i--) {
      const c = this.chips[i]; c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 900 * dt; c.rot += dt * 12;
      if (c.t > 1.2) this.chips.splice(i, 1);
    }
    for (const [id, t] of this.g.wob) { if (t <= dt) this.g.wob.delete(id); else this.g.wob.set(id, t - dt); }
  }

  private stepLumber(dt: number) {
    const L = this.lumber; if (!L) return;
    const k = this.scale(), W = this.w.W;
    L.t += dt;
    const standX = L.treeX - L.dir * (62 * 0.42 + 14) * k;
    if (L.phase === 'grow') {
      L.h = Math.min(1, L.t / 1.2);
      if (L.t > 1.2) { L.phase = 'walk'; L.t = 0; }
    } else if (L.phase === 'walk') {
      L.x += L.dir * 80 * k * dt;
      if ((L.dir === 1 && L.x >= standX) || (L.dir === -1 && L.x <= standX)) { L.x = standX; L.phase = 'chop'; L.t = 0; }
    } else if (L.phase === 'chop') {
      const prev = L.swing; L.swing = (L.t % 0.55) / 0.55;
      if (L.swing < prev) {
        L.hits++; sfx('chop');
        const y = this.ground(L.treeX) - 10 * k;
        for (let n = 0; n < 6; n++) this.chips.push({ x: L.treeX, y, vx: -L.dir * rnd(40, 160), vy: -rnd(120, 260), t: 0, rot: rnd(0, 6) });
        for (let n = 0; n < 5; n++) this.w.chunk(L.treeX + rnd(-14, 14) * k, this.ground(L.treeX) - rnd(30, 70) * k, rnd(-40, 40), -rnd(20, 80), 2);
        if (L.hits >= 4) { L.phase = 'fall'; L.t = 0; L.angV = 0.4; }
      }
    } else if (L.phase === 'fall') {
      L.angV += 7 * dt; L.ang += L.angV * dt;
      if (L.ang >= Math.PI / 2) {
        L.ang = Math.PI / 2; L.phase = 'rest'; L.t = 0; sfx('thud');
        const y = this.ground(L.treeX);
        for (let n = 0; n < 22; n++) this.w.chunk(L.treeX + L.dir * rnd(10, 80) * k, y - 4, rnd(-120, 120), -rnd(60, 200), 2.5);
      }
    } else if (L.phase === 'rest') {
      if (L.t > 0.5) { L.phase = 'cheer'; L.t = 0; sfx('on'); }
    } else if (L.phase === 'cheer') {
      // happy hops with arms up, a few sparkles
      if (Math.random() < dt * 14) this.chips.push({ x: L.x + rnd(-20, 20) * k, y: this.ground(L.x) - rnd(50, 80) * k, vx: rnd(-60, 60), vy: -rnd(120, 220), t: 0, rot: 0, star: true });
      if (L.t > 1.6) { L.phase = 'drag'; L.t = 0; L.dir = (L.dir * -1) as 1 | -1; }
    } else if (L.phase === 'drag') {
      L.x += L.dir * 60 * k * dt;
      const want = L.x - L.dir * 12 * k;
      L.treeX += (want - L.treeX) * Math.min(1, dt * 4);
      if (L.x < -160 * k || L.x > W + 160 * k) this.lumber = null;
    }
  }

  private stepFight(dt: number) {
    const men = this.g.men.filter((m) => m.key && m.balls.length >= 2 && !(this.g.drag?.id === m.id));
    if (this.fights && men.length >= 2) {
      this.fightT -= dt;
      if (this.fightT <= 0) {
        this.fightT = rnd(2.5, 6);
        const a = men[Math.floor(Math.random() * men.length)];
        const others = men.filter((m) => m !== a && Math.abs(m.x - a.x) < 900 && Math.abs(m.x - a.x) > 40);
        const b = others[Math.floor(Math.random() * others.length)];
        if (b) this.throw(a, b);
      }
    }
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const s = this.balls[i]; s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 900 * dt;
      const tg = this.g.men.find((m) => m.id === s.to);
      let gone = s.t > 4 || s.y > this.w.H + 30;
      if (tg && !gone) {
        const P = stack(tg.balls);
        for (const p of P) {
          if (Math.hypot(s.x - tg.x, s.y - (tg.y + p.y)) < p.r + 5) {
            gone = true; this.g.wob.set(tg.id, 0.6); sfx('splat');
            for (let n = 0; n < 10; n++) this.w.chunk(s.x, s.y, rnd(-120, 120), -rnd(40, 160), 1.4);
            break;
          }
        }
      }
      if (gone) this.balls.splice(i, 1);
    }
  }

  private throw(a: Man, b: Man) {
    const P = stack(a.balls), Q = stack(b.balls);
    const hand = P[Math.min(1, P.length - 1)], target = Q[Math.min(1, Q.length - 1)];
    const dir = Math.sign(b.x - a.x);
    const x0 = a.x + dir * (hand.r + 4), y0 = a.y + hand.y - hand.r * 0.3;
    const x1 = b.x, y1 = b.y + target.y;
    const T = Math.max(0.55, Math.min(1.3, Math.abs(x1 - x0) / 520));
    this.balls.push({ x: x0, y: y0, vx: (x1 - x0) / T, vy: (y1 - y0) / T - 0.5 * 900 * T, t: 0, from: a.id, to: b.id });
    this.g.wob.set(a.id, 0.25);
    sfx('pop');
  }

  private scale() { return 1.6 * Math.max(0.75, Math.min(1.5, this.w.H / 900)); }

  // ---------- drawing ----------
  /** On the wallpaper layer: the flying car over the rooftops (windows are cut out of it afterwards). */
  drawBack(ctx: CanvasRenderingContext2D, now: number, _W: number, _H: number) {
    if (this.car) this.car.draw(ctx, now, this.unit());
  }

  /** In front: the lumberjack, the fir, chips and flying snowballs. */
  drawFront(ctx: CanvasRenderingContext2D, now: number) {
    const L = this.lumber, k = this.scale();
    const gs = k * 1.15;
    for (const d of this.falling) {
      if (d.kind === 'gift') drawGift(ctx, d.x, d.y, gs, d.color);
      else { ctx.fillStyle = d.color; ctx.beginPath(); ctx.arc(d.x, d.y - 4 * gs, 4 * gs, 0, 6.283); ctx.fill(); }
    }
    for (const b of this.baubles) {
      ctx.globalAlpha = Math.min(1, b.life / 2);
      const r = 4.5 * gs, gr = ctx.createRadialGradient(b.x - r * 0.4, b.y - r * 1.4, r * 0.2, b.x, b.y - r, r);
      gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, b.color); gr.addColorStop(1, b.color);
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(b.x, b.y - r, r, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#d8c48a'; ctx.fillRect(b.x - r * 0.3, b.y - r * 2.2, r * 0.6, r * 0.4);
    }
    ctx.globalAlpha = 1;
    const catGift = this.gifts.find((g) => g.cat);
    for (const g of this.gifts) if (g !== catGift) { ctx.globalAlpha = Math.min(1, g.life / 2); drawGift(ctx, g.x, g.y, gs, g.color, g.open); }
    ctx.globalAlpha = 1;
    if (this.cat) {
      const env = this.catEnv();
      if (catGift && this.cat.pose === 'box') { this.cat.draw(ctx, now, env); drawGift(ctx, catGift.x, catGift.y, gs, catGift.color, 1); }
      else { if (catGift) drawGift(ctx, catGift.x, catGift.y, gs, catGift.color, 1); this.cat.draw(ctx, now, env); }
    }
    if (L) {
      const gy = this.ground(L.treeX);
      ctx.save(); ctx.translate(L.treeX, gy);
      ctx.rotate(L.fd * L.ang);
      fir(ctx, 62 * k * L.h, L.hits);
      ctx.restore();
      if (L.phase !== 'grow') {
        const walking = L.phase === 'walk' || L.phase === 'drag';
        const swing = L.phase === 'chop' ? L.swing : -1;
        const hop = L.phase === 'cheer' ? Math.abs(Math.sin(L.t * 7)) * 16 * k : 0;
        yeti(ctx, L.x, this.ground(L.x) - hop, k, L.dir, walking ? now / 1000 : 0, swing, L.phase === 'drag', L.phase === 'cheer');
      }
    }
    for (const c of this.chips) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.globalAlpha = Math.max(0, 1 - c.t / 1.2);
      if (c.star) { ctx.fillStyle = '#ffe27a'; ctx.beginPath(); for (let q = 0; q < 8; q++) { const r = q % 2 ? 2 : 6, a = q * Math.PI / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.fill(); }
      else { ctx.fillStyle = '#d9a35e'; ctx.fillRect(-3, -1.5, 6, 3); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    for (const s of this.balls) {
      const g = ctx.createRadialGradient(s.x - 2, s.y - 2, 1, s.x, s.y, 6);
      g.addColorStop(0, '#fff'); g.addColorStop(1, '#b8c1e6');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, 6, 0, 6.283); ctx.fill();
    }
  }
}

// ---------- the small fir: round and fluffy, made of overlapping puffs ----------
const FIR_PUFFS: [number, number, number][] = (() => {
  // [x, y, r] in units of the tree height, from the bottom row up; fixed so it doesn't flicker
  const out: [number, number, number][] = [];
  const rows = [[0.2, 0.36, 5], [0.4, 0.3, 4], [0.58, 0.22, 3], [0.74, 0.14, 2], [0.86, 0.08, 1]] as const;
  for (const [y, half, n] of rows) {
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : i / (n - 1) * 2 - 1;
      out.push([u * half, y - Math.abs(u) * 0.03, 0.1 + half * 0.22]);
    }
  }
  return out;
})();
function fir(ctx: CanvasRenderingContext2D, h: number, hits: number) {
  if (h < 2) return;
  ctx.fillStyle = '#6b4226'; ctx.beginPath(); ctx.roundRect(-h * 0.06, -h * 0.14, h * 0.12, h * 0.14, h * 0.03); ctx.fill();
  if (hits) { ctx.fillStyle = '#e8c48a'; ctx.fillRect(-h * 0.06, -h * 0.08, h * 0.12 * Math.min(1, hits / 4), h * 0.04); }
  // dark outline layer, then the body, then light tufts, then snow caps
  const layer = (grow: number, dy: number, col: string | CanvasGradient, only?: (k: number) => boolean) => {
    ctx.fillStyle = col; ctx.beginPath();
    FIR_PUFFS.forEach(([x, y, r], k) => { if (only && !only(k)) return; ctx.moveTo(x * h + r * h * grow, -y * h + dy * h); ctx.arc(x * h, -y * h + dy * h, r * h * grow, 0, 6.283); });
    ctx.fill();
  };
  layer(1.08, 0.01, '#1d4a30');
  const g = ctx.createLinearGradient(-h * 0.4, -h, h * 0.4, 0);
  g.addColorStop(0, '#5fae6a'); g.addColorStop(0.6, '#3a8450'); g.addColorStop(1, '#2a6a3f');
  layer(1, 0, g);
  layer(0.55, -0.03, 'rgba(140,210,140,.35)');
  ctx.fillStyle = '#f6f8ff';
  FIR_PUFFS.forEach(([x, y, r], k) => {
    if (k % 3 === 1) return; // leave some puffs bare so it reads as a fluffy green tree, not polka dots
    ctx.beginPath(); ctx.ellipse(x * h - r * h * 0.2, -y * h - r * h * 0.7, r * h * 0.5, r * h * 0.2, -0.2, 0, 6.283); ctx.fill();
  });
  // a little star-shaped snow tuft on top
  ctx.beginPath(); ctx.arc(0, -h * 0.97, h * 0.07, 0, 6.283); ctx.fill();
}

// ---------- the little yeti: round, white and fluffy, with a small axe ----------
const FLUFF: [number, number, number][] = [
  [0, -30, 17], [-12, -22, 11], [12, -22, 11], [-14, -36, 10], [14, -36, 10], [0, -46, 13], [-9, -52, 8], [9, -52, 8], [0, -14, 12], [-10, -12, 8], [10, -12, 8],
];
function yeti(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, dir: 1 | -1, walkT: number, swing: number, dragging: boolean, cheer: boolean) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * k, k);
  const step = walkT ? Math.sin(walkT * 9) : 0;
  ctx.translate(0, -(walkT ? Math.abs(step) * 2 : 0));
  // feet
  ctx.fillStyle = '#9fb3cf';
  ctx.beginPath(); ctx.ellipse(-6 + step * 4, -2, 7, 4, 0, 0, 6.283); ctx.ellipse(7 - step * 4, -2, 7, 4, 0, 0, 6.283); ctx.fill();
  // back arm (cheering: both arms up)
  const arm = (ang: number, len = 14) => {
    ctx.save(); ctx.rotate(ang);
    ctx.fillStyle = '#e9eef8'; ctx.beginPath(); ctx.ellipse(len * 0.55, 0, len * 0.6, 5.5, 0, 0, 6.283); ctx.fill();
    ctx.restore();
  };
  if (cheer) { ctx.save(); ctx.translate(-9, -34); arm(-2.3 + Math.sin(Date.now() / 90) * 0.2); ctx.restore(); }
  // fluffy body: outline puffs, then fill puffs, then soft highlights
  ctx.fillStyle = '#b9c6dd'; ctx.beginPath(); for (const [px, py, r] of FLUFF) { ctx.moveTo(px + r + 1.5, py); ctx.arc(px, py, r + 1.5, 0, 6.283); } ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); for (const [px, py, r] of FLUFF) { ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, 6.283); } ctx.fill();
  ctx.fillStyle = 'rgba(200,214,240,.55)'; ctx.beginPath(); for (const [px, py, r] of FLUFF) { if (py > -26) { ctx.moveTo(px + r * 0.5, py + r * 0.3); ctx.arc(px, py + r * 0.3, r * 0.5, 0, 6.283); } } ctx.fill();
  // face
  ctx.fillStyle = '#a9c4ea'; ctx.beginPath(); ctx.ellipse(4, -40, 9, 8, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#1d2433';
  if (cheer) { // happy closed eyes ^ ^
    ctx.strokeStyle = '#1d2433'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-1, -41); ctx.lineTo(1, -43); ctx.lineTo(3, -41); ctx.moveTo(6, -41); ctx.lineTo(8, -43); ctx.lineTo(10, -41); ctx.stroke();
    ctx.fillStyle = '#e0596a'; ctx.beginPath(); ctx.ellipse(5, -36, 3.5, 2.6, 0, 0, Math.PI); ctx.fill();
  } else {
    ctx.beginPath(); ctx.arc(1, -42, 1.7, 0, 6.283); ctx.arc(8, -42, 1.7, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#1d2433'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(5, -38, 2.5, 0.2, Math.PI - 0.2); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,140,160,.5)'; ctx.beginPath(); ctx.arc(-2, -37, 2.2, 0, 6.283); ctx.arc(11, -37, 2.2, 0, 6.283); ctx.fill();
  // little horns
  ctx.fillStyle = '#e8d3a6'; ctx.beginPath(); ctx.moveTo(-6, -58); ctx.quadraticCurveTo(-10, -66, -4, -68); ctx.quadraticCurveTo(-4, -62, -2, -58); ctx.fill();
  ctx.beginPath(); ctx.moveTo(6, -58); ctx.quadraticCurveTo(10, -66, 4, -68); ctx.quadraticCurveTo(4, -62, 2, -58); ctx.fill();
  // front arm with the axe
  ctx.save(); ctx.translate(11, -31);
  let a: number;
  if (cheer) a = -1.2 + Math.sin(Date.now() / 90 + 1) * 0.2;
  else if (swing >= 0) a = swing < 0.6 ? -1.75 + (swing / 0.6) * 0.3 : -1.45 + ((swing - 0.6) / 0.4) * 2.6;
  else if (dragging) a = 2.6;
  else a = 0.6 + step * 0.2;
  ctx.rotate(a);
  if (!dragging) {
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(13, -12); ctx.lineTo(15, 14); ctx.stroke();
    ctx.fillStyle = '#b9c2cc'; ctx.beginPath(); ctx.moveTo(11, -14); ctx.lineTo(22, -18); ctx.lineTo(22, -5); ctx.lineTo(13, -7); ctx.fill();
  }
  ctx.fillStyle = '#e9eef8'; ctx.beginPath(); ctx.ellipse(8, 0, 9, 5.5, 0, 0, 6.283); ctx.fill();
  ctx.restore();
  ctx.restore();
}
