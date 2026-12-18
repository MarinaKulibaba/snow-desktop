import { World, type Surf } from './world';
import { manSprite, manBox, tractorImg, TRACTOR_BOX, type Look } from './sprites';
import { stack } from '../../src/scene/snowmen/parts';
import { sfx } from '../../src/audio/ambient';
import { Tree } from './tree';

// Everything that lives on the snow: snowmen, the tractor, rolling snowballs and the slingshot.

export type Man = {
  id: string;
  key: string | null; rx: number;     // attached to a surface (rx from its left end) …
  x: number; y: number; vy: number;   // … or falling freely
  balls: number[]; look: Look;
};

const DEFAULT_LOOK: Look = { hat: 'knit', eyes: 'coal', nose: 'carrot', mouth: 'coal', buttons: 'coal', arms: 'twigs', scarf: 'red' };
const BARE: Look = { hat: 'none', eyes: 'coal', nose: 'carrot', mouth: 'coal', buttons: 'coal', arms: 'twigs', scarf: 'none' };
const TS = 0.19;          // tractor scale: local units → px
const FRONT = 252 * TS;   // blade tip distance from the tractor's origin
const uid = () => Math.random().toString(36).slice(2, 9);

type Tractor = { key: string | null; x: number; y: number; vy: number; dir: 1 | -1; paused: boolean; load: number; rot: number };
type Shot = { x: number; y: number; vx: number; vy: number; t: number; r: number };

export class Game {
  men: Man[] = [];
  tractor: Tractor | null = null;
  snowPiles: { x: number; t: number; used: boolean }[] = []; // snow left behind by broken snowmen
  roll: { key: string; x: number; r: number; spin: number } | null = null;
  drag: { id: string; dx: number; dy: number; sx: number; sy: number; moved: boolean; tilt: number; lx: number } | null = null;
  sling = false;
  pull: { x: number; y: number } | null = null;
  shots: Shot[] = [];
  autoTractor = true;
  snowmanLimit = 6;
  private autoT = 12;
  onSelect: (id: string | null) => void = () => {};
  onChange: () => void = () => {};

  wob = new Map<string, number>(); // snowmen shaking after throwing or being hit
  hop = new Map<string, number>(); // a snowman that has just hit someone jumps
  tree = new Tree();
  constructor(public w: World) {}

  // ---------- persistence ----------
  save() {
    try { localStorage.setItem('snow-desktop:men', JSON.stringify(this.men.map((m) => ({ x: m.x, balls: m.balls, look: m.look })))); } catch { /* ignore */ }
  }
  load() {
    this.tree.load(innerWidth);
    try {
      const raw = localStorage.getItem('snow-desktop:men');
      if (!raw) return;
      (JSON.parse(raw) as { x: number; balls: number[]; look: Look }[]).forEach((m) =>
        this.men.push({ id: uid(), key: null, rx: 0, x: m.x, y: -40 - Math.random() * 200, vy: 0, balls: m.balls, look: m.look }),
      );
    } catch { /* ignore */ }
  }

  surf(key: string | null) { return key ? this.w.surfs.get(key) ?? null : null; }

  maxR(s: Surf) { return s.kind === 'floor' ? 40 : s.kind === 'icon' ? 14 : 26; }

  // ---------- hit tests ----------
  manAt(x: number, y: number) {
    for (let i = this.men.length - 1; i >= 0; i--) {
      const m = this.men[i];
      const b = manBox(m.balls);
      const R = m.balls[0];
      if (x > m.x - R * 1.15 && x < m.x + R * 1.15 && y < m.y + 2 && y > m.y - b.ay * 0.92) return m;
    }
    return null;
  }
  tractorAt(x: number, y: number) {
    const t = this.tractor;
    return !!t && Math.abs(x - (t.x + t.dir * 20 * TS * 4)) < 270 * TS && y > t.y - 300 * TS && y < t.y + 4;
  }
  pileAt(x: number, y: number) {
    for (const s of this.w.sorted) {
      if (x < s.x0 || x > s.x1 || !this.w.visible(s, x)) continue;
      const h = this.w.heightAt(s, x);
      if ((h >= 1.5 || s.kind === 'floor') && y > s.top - Math.max(h, 4) - 6 && y < s.top + 4) return s;
    }
    return null;
  }
  wantsPointer(x: number, y: number) {
    return this.sling || !!this.drag || !!this.roll || !!this.manAt(x, y) || this.tree.hit(x, y) || this.tractorAt(x, y) || !!this.pileAt(x, y);
  }

  // ---------- pointer ----------
  down(x: number, y: number) {
    if (this.sling) {
      const f = this.fork();
      if (Math.hypot(x - f.x, y - f.y) < f.s * 1.2) { this.pull = this.clampPull(x, y); sfx('click'); }
      return true;
    }
    if (this.tractorAt(x, y) && this.tractor) { this.tractor.paused = !this.tractor.paused; sfx('click'); return true; }
    const m = this.manAt(x, y);
    if (m) {
      this.drag = { id: m.id, dx: m.x - x, dy: m.y - y, sx: x, sy: y, moved: false, tilt: 0, lx: x };
      return true;
    }
    if (this.tree.hit(x, y)) {
      this.tree.lightsOn = !this.tree.lightsOn;
      this.tree.save();
      sfx(this.tree.lightsOn ? 'on' : 'off');
      this.onChange();
      return true;
    }
    const s = this.pileAt(x, y);
    if (s) {
      this.roll = { key: s.key, x, r: 5, spin: 0 };
      this.onSelect(null);
      return true;
    }
    return false;
  }

  move(x: number, y: number) {
    if (this.pull) { this.pull = this.clampPull(x, y); return; }
    const d = this.drag;
    if (d) {
      if (!d.moved && Math.hypot(x - d.sx, y - d.sy) < 6) return;
      if (!d.moved) { d.moved = true; sfx('pop'); this.onSelect(null); }
      if (d.id === '__tree') {
        const t = this.tree;
        t.key = null; t.vy = 0; t.x = x + d.dx; t.y = y + d.dy - 20;
        d.tilt = Math.max(-10, Math.min(10, d.tilt * 0.7 + (x - d.lx) * 0.3)); d.lx = x;
        return;
      }
      const m = this.men.find((o) => o.id === d.id);
      if (!m) return;
      m.key = null; m.vy = 0;
      m.x = x + d.dx; m.y = y + d.dy - 26; // lifted a little above the cursor point
      d.tilt = Math.max(-14, Math.min(14, d.tilt * 0.7 + (x - d.lx) * 0.4));
      d.lx = x;
      return;
    }
    const r = this.roll;
    if (r) {
      const s = this.surf(r.key);
      if (!s) { this.roll = null; return; }
      const nx = Math.max(s.x0 + r.r, Math.min(s.x1 - r.r, x));
      const dist = Math.abs(nx - r.x);
      const got = this.w.take(s, nx, r.r * 0.8, 0.25 + dist * 0.05);
      r.r = Math.min(this.maxR(s), r.r + (0.02 * dist + got * 0.25) * (1 - r.r / (this.maxR(s) + 6)));
      r.spin += (nx - r.x) / r.r;
      r.x = nx;
    }
  }

  up(x: number, y: number) {
    if (this.pull) { this.fire(); return; }
    const d = this.drag;
    if (d) {
      this.drag = null;
      if (d.id === '__tree') {
        if (!d.moved) this.onSelect('__tree');
        else { this.tree.key = null; this.tree.vy = 0; this.tree.save(); }
        return;
      }
      const m = this.men.find((o) => o.id === d.id);
      if (!m) return;
      if (!d.moved) { this.onSelect(m.id); return; }
      // let it drop onto whatever is below
      m.key = null; m.vy = 0;
      void x; void y;
      this.save();
      return;
    }
    const r = this.roll;
    if (r) {
      this.roll = null;
      const s = this.surf(r.key);
      if (!s) return;
      if (r.r < 8) { this.w.deposit(s, r.x, r.r, 2); return; }
      const target = this.men.find((m) => m.key === s.key && Math.abs(m.x - r.x) < m.balls[0] * 1.8 + 12 && m.balls.length < 3);
      if (target) {
        const top = target.balls[target.balls.length - 1];
        target.balls = [...target.balls, Math.max(5, Math.min(r.r, top * 0.86))];
        if (target.balls.length === 2) target.look = { ...DEFAULT_LOOK };
        if (target.balls.length === 3) this.onSelect(target.id);
      } else {
        this.men.push({ id: uid(), key: s.key, rx: r.x - s.x0, x: r.x, y: s.top, vy: 0, balls: [r.r], look: { ...BARE } });
      }
      sfx('pop');
      this.save();
      this.onChange();
    }
  }

  // ---------- simulation ----------
  step(dt: number) {
    const w = this.w;
    for (const m of this.men) {
      if (this.drag?.id === m.id && this.drag.moved) continue;
      const s = this.surf(m.key);
      if (s) {
        if (m.rx < -2 || m.rx > s.x1 - s.x0 + 2) { m.key = null; m.vy = -40; }
        else { m.x = s.x0 + m.rx; m.y = s.top; continue; }
      }
      const py = m.y;
      m.vy += 1500 * dt;
      m.y += m.vy * dt;
      m.x = Math.max(10, Math.min(w.W - 10, m.x));
      const hit = w.landing(m.x, py, m.y, false);
      if (hit && m.vy > 0) {
        m.key = hit.key; m.rx = m.x - hit.x0; m.y = hit.top;
        w.take(hit, m.x, m.balls[0] * 0.8);
        if (m.vy > 500) { for (let k = 0; k < 10; k++) w.chunk(m.x, hit.top - 4, (Math.random() - 0.5) * 200, -150, 0.6); sfx('crunch'); }
        m.vy = 0;
        this.save();
      } else if (m.y > w.H + 100) { m.y = -60; }
    }

    this.tree.step(dt, w);
    this.stepTractor(dt);
    this.stepShots(dt);

    // the tractor comes on its own when a window is buried or there are too many snowmen
    this.autoT -= dt;
    if (this.autoT <= 0) {
      this.autoT = 8;
      if (!this.tractor && this.autoTractor) {
        if (this.men.length > this.snowmanLimit) {
          const m = this.men.find((o) => o.key);
          if (m) this.callTractor(this.surf(m.key));
        } else {
          let best: Surf | null = null, bv = 0;
          for (const s of w.surfs.values()) {
            if (s.kind !== 'win' || !s.spans.length) continue;
            let sum = 0; for (const v of s.h) sum += v;
            const avg = sum / s.h.length;
            if (avg > s.max * 0.45 && avg > bv) { bv = avg; best = s; }
          }
          if (best) this.callTractor(best);
        }
      }
    }
  }

  callTractor(target?: Surf | null) {
    const w = this.w;
    if (!target) {
      let bv = -1;
      for (const s of w.surfs.values()) {
        if (!s.spans.length) continue;
        let sum = 0; for (const v of s.h) sum += v;
        const v = s.kind === 'floor' ? sum * 0.2 : sum;
        if (v > bv) { bv = v; target = s; }
      }
    }
    if (!target) return;
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    if (target.kind === 'floor') {
      this.tractor = { key: target.key, x: dir > 0 ? -60 : w.W + 60, y: target.top, vy: 0, dir, paused: false, load: 0, rot: 0 };
    } else {
      // drops in from above onto the visible end of the window
      const span = dir > 0 ? target.spans[0] : target.spans[target.spans.length - 1];
      const x = dir > 0 ? span[0] + 30 : span[1] - 30;
      this.tractor = { key: null, x, y: -40, vy: 0, dir, paused: false, load: 0, rot: 0 };
    }
    sfx('on');
  }

  stepTractor(dt: number) {
    const t = this.tractor, w = this.w;
    if (!t) return;
    const s = this.surf(t.key);
    if (s) {
      t.y = s.top;
      if (t.paused) return;
      const sp = 85;
      t.x += t.dir * sp * dt;
      t.rot += (sp * dt) / (38 * TS) * t.dir;
      const front = t.x + t.dir * FRONT;
      if (front > s.x0 && front < s.x1) {
        const got = w.take(s, front, 7);
        t.load = Math.min(30, t.load + got * 0.35);
        // the blade also scoops up the snow piles left by snowmen
        if (s.kind === 'floor') this.snowPiles = this.snowPiles.filter((p) => { if (Math.abs(p.x - front) > 34) return true; t.load = Math.min(30, t.load + 3); return false; });
        if (got > 0.5 && Math.random() < 0.5) w.chunk(front + t.dir * 6, s.top - 6, t.dir * 120, -140, 0.2);
      }
      // push snowmen standing in the way
      for (const m of this.men) {
        if (m.key !== s.key) continue;
        const R = m.balls[0];
        const rel = (m.x - front) * t.dir;
        if (rel > -R * 0.9 && rel < R) {
          const crowded = this.men.length > this.snowmanLimit;
          m.rx = front + t.dir * R - s.x0;
          if (crowded && Math.random() < dt * 0.8) { this.breakMan(m, 99, t.dir); break; }
        }
      }
      // over the edge: the load falls off and the tractor drops to the next surface
      const pastEdge = s.kind !== 'floor' && (t.dir > 0 ? t.x > s.x1 + 8 : t.x < s.x0 - 8);
      if (pastEdge) {
        for (let k = 0; k < t.load; k += 1.2) w.chunk(front, s.top - 6, t.dir * 90, -60, 1.2);
        t.load = 0;
        t.key = null; t.vy = 0;
      }
      if (t.x < -140 || t.x > w.W + 140) this.tractor = null;
      return;
    }
    // falling
    const py = t.y;
    t.vy += 1500 * dt;
    t.y += t.vy * dt;
    t.x += t.dir * 30 * dt;
    const hit = w.landing(t.x, py, t.y, false);
    if (hit && t.vy > 0) {
      t.key = hit.key; t.y = hit.top;
      if (t.vy > 300) { for (let k = 0; k < 12; k++) w.chunk(t.x, hit.top - 4, (Math.random() - 0.5) * 220, -160, 0.4); sfx('crunch'); }
      t.vy = 0;
    }
    if (t.y > w.H + 100) this.tractor = null;
  }

  breakMan(m: Man, ball: number, dir: number) {
    const P = stack(m.balls);
    const from = Math.min(ball, P.length - 1);
    for (let i = from; i < P.length; i++)
      for (let k = 0; k < 10; k++) this.w.chunk(m.x + (Math.random() - 0.5) * P[i].r, m.y + P[i].y, dir * 160 + (Math.random() - 0.5) * 200, -220, P[i].r * 0.12);
    sfx('crunch');
    if (from === 0) this.men = this.men.filter((o) => o !== m);
    else m.balls = m.balls.slice(0, from);
    this.save();
    this.onChange();
  }

  removeAll() { this.men.forEach((m) => this.breakMan(m, 0, 0)); this.men = []; this.save(); }

  // ---------- slingshot ----------
  fork() {
    const s = 120;
    const base = this.w.info.dock ? this.w.info.dock.y : Math.min(this.w.info.floorY, this.w.H);
    return { x: this.w.W / 2, y: base - s * 0.75, s, gap: s * 0.36 };
  }
  clampPull(px: number, py: number) {
    const f = this.fork();
    let dx = px - f.x, dy = py - f.y;
    const len = Math.hypot(dx, dy), m = f.s * 0.9;
    if (len > m) { dx *= m / len; dy *= m / len; }
    return { x: f.x + dx, y: f.y + dy };
  }
  fire() {
    const f = this.fork(), p = this.pull!;
    this.pull = null;
    const K = 10;
    const vx = (f.x - p.x) * K, vy = (f.y - p.y) * K;
    if (Math.hypot(vx, vy) < 150) return;
    this.shots.push({ x: p.x, y: p.y, vx, vy, t: 0, r: 9 });
    sfx('pop');
  }
  stepShots(dt: number) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 1100 * dt;
      let gone = s.y > this.w.H + 30 || s.x < -30 || s.x > this.w.W + 30 || s.t > 4;
      if (!gone && s.t > 0.05) {
        for (const m of this.men) {
          const P = stack(m.balls);
          for (let k = P.length - 1; k >= 0; k--) {
            if (Math.hypot(s.x - m.x, s.y - (m.y + P[k].y)) < P[k].r + s.r) { this.breakMan(m, k, Math.sign(s.vx) || 1); gone = true; break; }
          }
          if (gone) break;
        }
      }
      if (!gone && s.t > 0.15 && this.tree.hit(s.x, s.y)) {
        for (let k = 0; k < 20; k++) this.w.chunk(s.x, s.y, (Math.random() - 0.5) * 200, -Math.random() * 160, 0.4);
        gone = true; sfx('on');
      }
      if (!gone && s.vy > 0) {
        // hitting a pile knocks snow off; hitting a window splats
        const sf = this.w.landing(s.x, s.y - s.vy * dt, s.y);
        if (sf) { this.w.shake(sf, 0.6, Math.sign(s.vx) * 80, -120); this.w.deposit(sf, s.x, 3, 2); gone = true; sfx('crunch'); }
      }
      if (!gone) for (const r of this.w.info.windows) {
        if (s.t > 0.35 && s.x > r.x && s.x < r.x + r.w && s.y > r.y && s.y < r.y + r.h) {
          for (let k = 0; k < 14; k++) this.w.chunk(s.x, s.y, (Math.random() - 0.5) * 240, -Math.random() * 200, 0.3);
          gone = true; sfx('crunch'); break;
        }
      }
      if (gone) this.shots.splice(i, 1);
    }
  }

  // ---------- drawing ----------
  draw(ctx: CanvasRenderingContext2D, now: number) {
    const w = this.w;
    for (const m of this.men) {
      const s = this.surf(m.key);
      const dragging = this.drag?.id === m.id && this.drag.moved;
      if (s && !w.visible(s, m.x) && !dragging) continue; // hidden behind a window in front
      const sp = manSprite(m.balls, m.look);
      if (!sp.ready) continue;
      ctx.save();
      ctx.translate(m.x, m.y);
      const hp = this.hop.get(m.id);
      if (hp) ctx.translate(0, -Math.sin((hp / 0.6) * Math.PI) * 22);
      const wb = this.wob.get(m.id);
      if (wb) ctx.rotate(Math.sin(wb * 40) * wb * 0.25);
      if (dragging) {
        ctx.rotate((this.drag!.tilt * Math.PI) / 180);
        ctx.shadowColor = 'rgba(10,16,50,.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 16;
      }
      ctx.drawImage(sp.img, -sp.ax, -sp.ay, sp.w, sp.h);
      ctx.restore();
    }
    if (this.roll) {
      const s = this.surf(this.roll.key);
      if (s) ball(ctx, this.roll.x, s.top - this.roll.r, this.roll.r, this.roll.spin);
    }
    const t = this.tractor;
    if (t && tractorImg.complete) {
      ctx.save();
      ctx.translate(t.x, t.y + 1 + (t.key && !t.paused ? Math.sin(now * 0.02) * 0.4 : 0));
      ctx.scale(t.dir * TS, TS);
      // headlight beam
      const g = ctx.createLinearGradient(180, 0, 520, 0);
      g.addColorStop(0, 'rgba(255,236,180,.45)'); g.addColorStop(1, 'rgba(255,236,180,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(178, -118); ctx.lineTo(560, -190); ctx.lineTo(560, -30); ctx.fill();
      ctx.drawImage(tractorImg, TRACTOR_BOX.x0, TRACTOR_BOX.y0, TRACTOR_BOX.w, TRACTOR_BOX.h);
      wheel(ctx, -92, -62, 62, t.rot);
      wheel(ctx, 118, -38, 38, t.rot * 1.6);
      if (t.load > 1) { ctx.fillStyle = '#f2f5ff'; ctx.beginPath(); ctx.ellipse(262 + t.load, -8, 22 + t.load * 2.4, 12 + t.load * 2.2, 0, Math.PI, 0); ctx.fill(); }
      if (t.paused) { ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(-40, -380, 22, 60); ctx.fillRect(0, -380, 22, 60); }
      ctx.restore();
    }
    if (this.sling) this.drawSling(ctx, now);
    for (const s of this.shots) ball(ctx, s.x, s.y, s.r * Math.max(0.4, 1 - s.t * 0.25), 0);
  }

  drawSling(ctx: CanvasRenderingContext2D, now: number) {
    const f = this.fork();
    if (this.pull) {
      let x = this.pull.x, y = this.pull.y, vx = (f.x - x) * 10, vy = (f.y - y) * 10;
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      for (let i = 0; i < 28; i++) {
        for (let j = 0; j < 3; j++) { x += vx * 0.016; y += vy * 0.016; vy += 1100 * 0.016; }
        ctx.globalAlpha = 1 - i / 28;
        ctx.beginPath(); ctx.arc(x, y, 3, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    const ballP = this.pull ?? { x: f.x, y: f.y + 2 + Math.sin(now * 0.002) * 1.5 };
    const tipL = { x: f.x - f.gap, y: f.y - f.s * 0.05 }, tipR = { x: f.x + f.gap, y: f.y - f.s * 0.05 };
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#6b1d22'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(tipR.x, tipR.y); ctx.lineTo(ballP.x, ballP.y); ctx.stroke();
    const wood = ctx.createLinearGradient(f.x - f.gap, 0, f.x + f.gap, 0);
    wood.addColorStop(0, '#5a3420'); wood.addColorStop(0.5, '#9a6337'); wood.addColorStop(1, '#5a3420');
    ctx.strokeStyle = wood; ctx.lineWidth = f.s * 0.11;
    ctx.beginPath();
    ctx.moveTo(f.x, f.y + f.s * 0.75); ctx.lineTo(f.x, f.y + f.s * 0.28);
    ctx.quadraticCurveTo(f.x - f.gap * 0.2, f.y + f.s * 0.12, tipL.x, tipL.y);
    ctx.moveTo(f.x, f.y + f.s * 0.28);
    ctx.quadraticCurveTo(f.x + f.gap * 0.2, f.y + f.s * 0.12, tipR.x, tipR.y);
    ctx.stroke();
    ctx.strokeStyle = '#8e1f2f'; ctx.lineWidth = f.s * 0.12;
    ctx.beginPath(); ctx.moveTo(f.x, f.y + f.s * 0.42); ctx.lineTo(f.x, f.y + f.s * 0.56); ctx.stroke();
    ball(ctx, ballP.x, ballP.y - 2, 9, 0);
    ctx.strokeStyle = '#8a2a2e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(tipL.x, tipL.y); ctx.lineTo(ballP.x, ballP.y); ctx.stroke();
  }
}

function ball(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, spin: number) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#e8ecfa'); g.addColorStop(1, '#a9b2de');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  if (spin) {
    ctx.strokeStyle = 'rgba(150,160,210,.6)'; ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.beginPath(); ctx.arc(x, y, r * 0.6, spin, spin + 1.3); ctx.stroke();
  }
}

function wheel(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number) {
  ctx.fillStyle = '#1d1a26'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#e3a836'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.48, 0, 6.283); ctx.fill();
  ctx.strokeStyle = '#9c6a16'; ctx.lineWidth = r * 0.12;
  for (let k = 0; k < 2; k++) {
    const a = rot + (k * Math.PI) / 2;
    ctx.beginPath(); ctx.moveTo(cx - Math.cos(a) * r * 0.48, cy - Math.sin(a) * r * 0.48); ctx.lineTo(cx + Math.cos(a) * r * 0.48, cy + Math.sin(a) * r * 0.48); ctx.stroke();
  }
}
