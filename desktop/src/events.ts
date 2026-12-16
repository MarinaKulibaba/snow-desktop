import { CELL, type World } from './world';
import type { Game, Man } from './game';
import { stack } from '../../src/scene/snowmen/parts';
import { sfx } from '../../src/audio/ambient';
import { LANE } from '../../src/scene/config';

// Little things that happen on their own in the village:
//  • a steam train runs along the street on the wallpaper now and then,
//  • a lumberjack walks in, chops down a small fir on the snow and drags it away,
//  • snowmen standing near each other have snowball fights.

const PW = 3520, PH = 1980; // village plate size, same cover mapping as the houses and the tree
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

type Puff = { x: number; y: number; r: number; vx: number; vy: number; t: number };
type Chip = { x: number; y: number; vx: number; vy: number; t: number; rot: number; star?: boolean };
type Ball = { x: number; y: number; vx: number; vy: number; t: number; from: string; to: string };

type Lumber = {
  phase: 'grow' | 'walk' | 'chop' | 'fall' | 'rest' | 'cheer' | 'drag';
  t: number; treeX: number; x: number; dir: 1 | -1; fd: 1 | -1; ang: number; angV: number; hits: number; swing: number; h: number;
};

export class Events {
  auto = true;           // trains and lumberjacks come by themselves
  fights = true;         // snowmen throw snowballs at each other
  train: { x: number | null; whistled: boolean } | null = null;
  lumber: Lumber | null = null;
  private puffs: Puff[] = [];
  private chips: Chip[] = [];
  private balls: Ball[] = [];
  private trainT = rnd(20, 35);
  private lumberT = rnd(40, 60);
  private fightT = rnd(3, 6);

  constructor(private w: World, private g: Game) {}

  // ---------- triggers ----------
  startTrain() { if (!this.train) { this.train = { x: null, whistled: false }; } }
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
    const W = this.w.W;
    if (this.auto) {
      this.trainT -= dt; if (this.trainT <= 0) { this.trainT = rnd(70, 140); this.startTrain(); }
      this.lumberT -= dt; if (this.lumberT <= 0) { this.lumberT = rnd(90, 170); this.startLumber(); }
    }

    // train
    const tr = this.train;
    if (tr) {
      const sc = Math.max(W / PW, this.w.H / PH);
      if (tr.x === null) tr.x = -TRAIN_LEN * sc - 20;
      tr.x += 260 * sc * dt;
      const tx = tr.x;
      if (!tr.whistled && tx > -TRAIN_LEN * sc * 0.4) { tr.whistled = true; sfx('whistle'); }
      if (Math.random() < dt * 9) {
        const oy = (this.w.H - PH * sc) / 2;
        this.puffs.push({ x: tx + 1435 * sc, y: oy + (LANE.y - 310) * sc, r: rnd(22, 34) * sc, vx: -rnd(40, 90) * sc, vy: -rnd(80, 130) * sc, t: 0 });
      }
      if (tx > W + 40) this.train = null;
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy *= 0.985; p.r *= 1 + dt * 0.7;
      if (p.t > 2.6) this.puffs.splice(i, 1);
    }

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
  /** On the wallpaper layer: the train on the village street (windows are cut out of it afterwards). */
  drawBack(ctx: CanvasRenderingContext2D, now: number, W: number, H: number) {
    const tr = this.train; if (!tr || tr.x === null) return;
    const sc = Math.max(W / PW, H / PH), oy = (H - PH * sc) / 2;
    const y = oy + LANE.y * sc;
    ctx.save();
    ctx.translate(tr.x, y);
    ctx.scale(sc, sc);
    drawTrain(ctx, now);
    ctx.restore();
    for (const p of this.puffs) {
      const a = Math.max(0, 0.38 * (1 - p.t / 2.6));
      ctx.fillStyle = `rgba(235,240,255,${a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
    }
  }

  /** In front: the lumberjack, the fir, chips and flying snowballs. */
  drawFront(ctx: CanvasRenderingContext2D, now: number) {
    const L = this.lumber, k = this.scale();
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

// ---------- the train: our own "Christmas Express" — red with gold, green trim, garlands of lights ----------
const TRAIN_LEN = 1500; // plate units, from the last coach to the engine's front
const RED = '#c62a2f', RED_D = '#8f1c22', GOLD = '#e0b04a', GREEN = '#2f6b45', CREAM = '#f3e6c8';
function garland(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, now: number, seed: number) {
  const n = Math.max(2, Math.round((x1 - x0) / 90));
  ctx.strokeStyle = GREEN; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y);
  for (let i = 0; i < n; i++) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n; ctx.quadraticCurveTo((a + b) / 2, y + 26, b, y); }
  ctx.stroke();
  const cols = ['#ffd86b', '#ff6b6b', '#7fd0ff', '#9cff9c'];
  for (let i = 0; i <= n * 2; i++) {
    const u = i / (n * 2), x = x0 + (x1 - x0) * u, seg = (u * n) % 1;
    const yy = y + 26 * 2 * seg * (1 - seg) * 0.98;
    const on = 0.55 + 0.45 * Math.sin(now / 260 + i * 1.7 + seed);
    ctx.globalAlpha = on; ctx.fillStyle = cols[(i + seed) % 4];
    ctx.beginPath(); ctx.arc(x, yy + 6, 7, 0, 6.283); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawTrain(ctx: CanvasRenderingContext2D, now: number) {
  // origin: left end of the last coach, on the rails; the train runs to the right
  const wheelRot = now / 160;
  const wheel = (x: number, r: number) => {
    ctx.fillStyle = RED_D; ctx.beginPath(); ctx.arc(x, -r, r, 0, 6.283); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, -r, r * 0.72, 0, 6.283); ctx.stroke();
    for (let k = 0; k < 3; k++) {
      const a = wheelRot + (k * Math.PI) / 3;
      ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * r * 0.7, -r - Math.sin(a) * r * 0.7); ctx.lineTo(x + Math.cos(a) * r * 0.7, -r + Math.sin(a) * r * 0.7); ctx.stroke();
    }
  };
  ctx.fillStyle = 'rgba(20,24,48,.35)'; ctx.fillRect(-20, -6, TRAIN_LEN + 40, 12);
  // two coaches: red with a cream window band, snow on the roof and a garland of lights
  for (let c = 0; c < 2; c++) {
    const x = c * 420;
    ctx.fillStyle = RED; ctx.beginPath(); ctx.roundRect(x, -230, 390, 180, 14); ctx.fill();
    ctx.fillStyle = CREAM; ctx.fillRect(x, -214, 390, 96);
    ctx.fillStyle = GREEN; ctx.beginPath(); ctx.roundRect(x - 8, -252, 406, 30, 14); ctx.fill();
    ctx.fillStyle = '#f4f7ff'; ctx.beginPath(); ctx.roundRect(x - 4, -266, 398, 20, 10); ctx.fill();
    ctx.fillStyle = GOLD; ctx.fillRect(x, -100, 390, 8);
    for (let k = 0; k < 4; k++) {
      const wx = x + 26 + k * 90;
      const gl = ctx.createLinearGradient(0, -205, 0, -125);
      gl.addColorStop(0, '#ffe6a0'); gl.addColorStop(1, '#ffad55');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.roundRect(wx, -205, 62, 78, 12); ctx.fill();
    }
    garland(ctx, x + 6, x + 384, -226, now, c);
    ctx.fillStyle = '#2a1a1c'; ctx.fillRect(x + 20, -52, 350, 14);
    wheel(x + 70, 34); wheel(x + 320, 34);
    ctx.fillStyle = '#3a2d28'; ctx.fillRect(x + 390, -80, 30, 10);
  }
  // tender full of presents
  const tx = 840;
  const gifts: [number, number, string, string][] = [[14, 60, '#2f8fd8', GOLD], [80, 74, GOLD, RED], [150, 52, '#7a3fc0', '#f4f7ff']];
  for (const [gx, gs, c1, c2] of gifts) {
    ctx.fillStyle = c1; ctx.fillRect(tx + gx, -190 - gs, gs, gs);
    ctx.fillStyle = c2; ctx.fillRect(tx + gx + gs / 2 - 5, -190 - gs, 10, gs); ctx.fillRect(tx + gx, -190 - gs / 2 - 5, gs, 10);
  }
  ctx.fillStyle = RED; ctx.beginPath(); ctx.roundRect(tx, -190, 200, 140, 10); ctx.fill();
  ctx.fillStyle = GOLD; ctx.fillRect(tx, -110, 200, 7);
  garland(ctx, tx + 6, tx + 194, -186, now, 2);
  wheel(tx + 50, 32); wheel(tx + 150, 32);
  ctx.fillStyle = '#3a2d28'; ctx.fillRect(tx + 200, -80, 20, 10);
  // engine
  const ex = 1060;
  ctx.fillStyle = RED; ctx.beginPath(); ctx.roundRect(ex, -270, 140, 220, 12); ctx.fill();
  ctx.fillStyle = GREEN; ctx.beginPath(); ctx.roundRect(ex - 10, -290, 160, 30, 10); ctx.fill();
  ctx.fillStyle = '#f4f7ff'; ctx.beginPath(); ctx.roundRect(ex - 6, -302, 152, 16, 8); ctx.fill();
  ctx.fillStyle = '#ffe6a0'; ctx.beginPath(); ctx.roundRect(ex + 30, -240, 70, 70, 12); ctx.fill();
  ctx.fillStyle = RED; ctx.beginPath(); ctx.roundRect(ex + 140, -200, 280, 130, 60); ctx.fill();
  ctx.fillStyle = GOLD; for (const bx of [200, 280, 360]) ctx.fillRect(ex + bx, -200, 10, 130);
  ctx.fillStyle = GREEN; ctx.beginPath(); ctx.roundRect(ex + 390, -195, 50, 120, 20); ctx.fill();
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(ex + 360, -200); ctx.lineTo(ex + 350, -290); ctx.lineTo(ex + 400, -290); ctx.lineTo(ex + 390, -200); ctx.fill();
  ctx.fillStyle = GREEN; ctx.fillRect(ex + 340, -305, 70, 18);
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(ex + 260, -212, 18, Math.PI, 0); ctx.fill();
  // a wreath with a red bow on the front
  ctx.strokeStyle = GREEN; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(ex + 415, -135, 30, 0, 6.283); ctx.stroke();
  for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + 0.3; ctx.fillStyle = '#ff6b6b'; ctx.beginPath(); ctx.arc(ex + 415 + Math.cos(a) * 30, -135 + Math.sin(a) * 30, 5, 0, 6.283); ctx.fill(); }
  ctx.fillStyle = RED; ctx.beginPath(); ctx.moveTo(ex + 415, -165); ctx.lineTo(ex + 395, -180); ctx.lineTo(ex + 395, -152); ctx.closePath(); ctx.moveTo(ex + 415, -165); ctx.lineTo(ex + 435, -180); ctx.lineTo(ex + 435, -152); ctx.closePath(); ctx.fill();
  // headlamp with a warm beam
  const beam = ctx.createLinearGradient(ex + 440, 0, ex + 760, 0);
  beam.addColorStop(0, 'rgba(255,230,170,.55)'); beam.addColorStop(1, 'rgba(255,230,170,0)');
  ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(ex + 440, -100); ctx.lineTo(ex + 780, -160); ctx.lineTo(ex + 780, -20); ctx.lineTo(ex + 440, -80); ctx.fill();
  ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(ex + 442, -90, 13, 0, 6.283); ctx.fill();
  ctx.fillStyle = GOLD; ctx.beginPath(); ctx.moveTo(ex + 420, -60); ctx.lineTo(ex + 470, -10); ctx.lineTo(ex + 420, -10); ctx.fill();
  ctx.fillStyle = '#2a1a1c'; ctx.fillRect(ex, -52, 430, 14);
  wheel(ex + 70, 40); wheel(ex + 190, 52); wheel(ex + 310, 52); wheel(ex + 400, 30);
  const a = wheelRot;
  ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ex + 190 + Math.cos(a) * 26, -52 + Math.sin(a) * 26); ctx.lineTo(ex + 310 + Math.cos(a) * 26, -52 + Math.sin(a) * 26); ctx.stroke();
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
