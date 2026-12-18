// Curious Christmas Cat — an original little ginger cat that lives along the bottom of the screen
// and does its own thing: wanders, sits and looks around, naps, hunts the cursor, climbs onto a window
// to peer into it, swats a bauble off the big tree, hides in presents, catches snowflakes and hugs snowmen.

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export type Win = { id: string; x: number; y: number; w: number; h: number };
export type CatEnv = {
  W: number; H: number; k: number;
  floor(x: number): number;                 // y of the snow surface on the floor at x
  winTop(id: string, x: number): number | null; // y of the snow on top of a window, null if gone
  windows: Win[];                           // front → back
  mouse: { x: number; y: number; t: number };
  tree: { x: number; y: number; h: number } | null;
  men: { id: string; x: number; y: number; h: number; floor: boolean }[];
  gifts: { id: number; x: number; y: number; open: number; cat: boolean }[];
  baubles: { x: number; y: number; vx: number; vy: number; color: string; life: number }[];
  piles: { x: number; t: number; used: boolean }[]; // fresh snow piles left by snowmen
  freeX(x: number): boolean;                // not in front of the Dock or the control panel
  sfx(kind: 'pop' | 'on' | 'click'): void;
  scratch(id: string, x: number): void;      // a scratch mark left on a window's glass
  loot(x: number, kind: 'hat' | 'scarf'): void; // something pulled out of a present
};

type Pose = 'walk' | 'sit' | 'stand' | 'crouch' | 'sleep' | 'air' | 'box' | 'loaf';
type Act =
  | { k: 'walk'; to: number; speed?: number }
  | { k: 'pose'; pose: Pose; dur: number; look?: 'up' | 'around' | 'mouse' | 'down' | 'away' | 'fwd'; paw?: 'swat' | 'up' | 'tap' | 'hug' | 'scratch' | 'look'; tilt?: number; hearts?: boolean; wiggle?: boolean; zzz?: boolean; roll?: boolean }
  | { k: 'jump'; x: number; y: number; perch: string | null; dur?: number }
  | { k: 'turn'; dir: 1 | -1 }
  | { k: 'do'; f: () => void };

export class Cat {
  x: number; y: number; dir: 1 | -1 = 1;
  perch: string | null = null;      // null = floor, else window id
  pose: Pose = 'sit';
  t = 0;                            // time in the current action
  private q: Act[] = [];
  private cur: Act | null = null;
  private jumpFrom = { x: 0, y: 0 };
  private huntCool = 8;
  private hearts: { x: number; y: number; t: number }[] = [];
  private zzz: { x: number; y: number; t: number }[] = [];
  enabled = true;
  calm = false;                     // Reduce Motion: mostly naps and sits
  hidden = false;                   // inside a snow pile: nothing is drawn
  wear = { hat: false, scarf: false }; // what the cat is wearing right now
  private wearT = 0;

  constructor(env: CatEnv) {
    this.x = this.pickX(env) ?? env.W * 0.2;
    this.y = env.floor(this.x);
  }

  private pickX(env: CatEnv, near?: number, span = 600) {
    for (let i = 0; i < 40; i++) {
      const x = near === undefined ? rnd(60, env.W - 60) : near + rnd(-span, span);
      if (x > 40 && x < env.W - 40 && env.freeX(x)) return x;
    }
    return null;
  }

  // ---------- behaviour choice (idle system) ----------
  private plan(env: CatEnv) {
    if (this.perch) { this.jumpDown(env); return; }
    const opts: [number, () => void][] = [
      [3, () => this.wander(env)],
      [2, () => this.q.push({ k: 'pose', pose: 'sit', dur: rnd(2, 4), look: 'around' })],
      [this.calm ? 6 : 1.2, () => this.sleep()],
      [this.calm ? 0 : 1.2, () => this.flakes()],
    ];
    if (!this.calm) {
      const win = this.reachableWindow(env);
      if (win) opts.push([1.6, () => this.peekWindow(env, win)]);
      if (env.tree && !env.baubles.some((b) => b.life > 30)) opts.push([1.2, () => this.swatBauble(env)]);
      const gift = env.gifts.find((g) => !g.cat);
      if (gift) opts.push([3, () => this.giftBox(env, gift)]);
      const pile = env.piles.find((p) => !p.used); if (pile) opts.push([3, () => this.intoPile(env, pile)]);
      const man = env.men.find((m) => m.floor && env.freeX(m.x + 40) );
      if (man) opts.push([1.6, () => this.hug(env, man)]);
    }
    let sum = opts.reduce((a, o) => a + o[0], 0), r = Math.random() * sum;
    for (const [w, f] of opts) { if ((r -= w) <= 0) { f(); return; } }
    opts[0][1]();
  }

  private wander(env: CatEnv) {
    const x = this.pickX(env, this.x, 500); if (x === null) return;
    this.q.push({ k: 'walk', to: x }, { k: 'pose', pose: 'sit', dur: rnd(1.5, 3.5), look: 'around' });
  }
  private sleep() {
    this.q.push({ k: 'pose', pose: 'loaf', dur: 0.8 }, { k: 'turn', dir: (this.dir * -1) as 1 | -1 }, { k: 'pose', pose: 'loaf', dur: 0.5 }, { k: 'turn', dir: this.dir },
      { k: 'pose', pose: 'sleep', dur: rnd(14, 26), zzz: true }, { k: 'pose', pose: 'sit', dur: 1.2, look: 'fwd' });
  }
  private flakes() {
    this.q.push({ k: 'pose', pose: 'sit', dur: 1.4, look: 'up' }, { k: 'pose', pose: 'stand', dur: 0.6, look: 'up', paw: 'up' },
      { k: 'jump', x: this.x + this.dir * 20, y: 0, perch: null, dur: 0.45 }, { k: 'pose', pose: 'stand', dur: 0.4, look: 'up', paw: 'swat' },
      { k: 'jump', x: this.x - this.dir * 10, y: 0, perch: null, dur: 0.45 }, { k: 'pose', pose: 'sit', dur: 2.5, look: 'up' });
  }
  private reachableWindow(env: CatEnv) {
    // a window whose top the cat can jump onto: not too high, with room on its top
    const ws = env.windows.filter((w) => w.w > 160 && w.y > env.H * 0.18 && env.winTop(w.id, w.x + w.w / 2) !== null);
    return ws.length ? pick(ws) : null;
  }
  private peekWindow(env: CatEnv, w: Win) {
    const side: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const below = side === 1 ? w.x + w.w + 24 : w.x - 24;
    if (below < 30 || below > env.W - 30) return this.wander(env);
    const top = side === 1 ? w.x + w.w - 26 : w.x + 26;
    this.q.push(
      { k: 'walk', to: below }, { k: 'turn', dir: (-side) as 1 | -1 }, { k: 'pose', pose: 'sit', dur: 0.8, look: 'up' },
      { k: 'pose', pose: 'crouch', dur: 0.5, wiggle: true },
      { k: 'jump', x: top, y: 0, perch: w.id, dur: 0.75 },
      { k: 'pose', pose: 'sit', dur: 0.6, look: 'down' },
      // lean over the edge into the window: paw scratches the glass, head tilts, a few taps
      { k: 'turn', dir: (-side) as 1 | -1 }, { k: 'walk', to: side === 1 ? w.x + w.w * 0.65 : w.x + w.w * 0.35, speed: 0.6 },
      { k: 'pose', pose: 'stand', dur: 0.45, look: 'down', paw: 'scratch' }, { k: 'do', f: () => env.scratch(w.id, this.x) },
      { k: 'pose', pose: 'stand', dur: 0.45, look: 'down', paw: 'scratch' }, { k: 'do', f: () => env.scratch(w.id, this.x) },
      { k: 'pose', pose: 'stand', dur: 0.45, look: 'down', paw: 'scratch' }, { k: 'do', f: () => env.scratch(w.id, this.x) },
      { k: 'pose', pose: 'stand', dur: 1.1, look: 'down', tilt: 0.35 },
      { k: 'pose', pose: 'stand', dur: 1.0, look: 'down', paw: 'tap' },
      { k: 'pose', pose: 'sit', dur: 2, look: 'around' },
    );
  }
  private jumpDown(env: CatEnv) {
    const w = env.windows.find((v) => v.id === this.perch);
    const side = w ? (this.x > w.x + w.w / 2 ? 1 : -1) : 1;
    const edge = w ? (side === 1 ? w.x + w.w - 10 : w.x + 10) : this.x;
    let land = edge + side * 50;
    if (land < 30 || land > env.W - 30 || !env.freeX(land)) land = edge - side * 60;
    this.q.push({ k: 'walk', to: edge }, { k: 'turn', dir: side as 1 | -1 }, { k: 'pose', pose: 'crouch', dur: 0.35 },
      { k: 'jump', x: land, y: 0, perch: null, dur: 0.7 }, { k: 'pose', pose: 'sit', dur: 1, look: 'fwd' });
  }
  private swatBauble(env: CatEnv) {
    const T = env.tree!; const side = Math.random() < 0.5 ? -1 : 1;
    const x = T.x + side * T.h * 0.2; // it may pass in front of the Dock for a moment; it never blocks clicks
    const color = pick(['#e04848', '#e8b84a', '#4a8ee0', '#b05ad0']);
    this.q.push({ k: 'walk', to: x }, { k: 'turn', dir: (-side) as 1 | -1 }, { k: 'pose', pose: 'sit', dur: 1, look: 'up' },
      { k: 'pose', pose: 'stand', dur: 0.7, look: 'up', paw: 'up' }, { k: 'pose', pose: 'stand', dur: 0.5, look: 'up', paw: 'swat' },
      { k: 'pose', pose: 'stand', dur: 0.5, look: 'up', paw: 'swat' },
      { k: 'do', f: () => { env.baubles.push({ x: x - side * 14, y: T.y - T.h * 0.2, vx: side * rnd(10, 30), vy: 0, color, life: 60 }); env.sfx('click'); } },
      { k: 'pose', pose: 'sit', dur: 0.9, look: 'down' },
      { k: 'walk', to: x + side * 50, speed: 1.6 }, { k: 'pose', pose: 'crouch', dur: 0.6, paw: 'swat' },
      { k: 'do', f: () => { const b = env.baubles[env.baubles.length - 1]; if (b) b.vx = side * 90; } },
      { k: 'walk', to: x + side * 120, speed: 1.6 }, { k: 'pose', pose: 'crouch', dur: 0.6, paw: 'swat' },
      { k: 'do', f: () => { const b = env.baubles[env.baubles.length - 1]; if (b) b.vx = side * 60; } },
      { k: 'walk', to: x + side * 170, speed: 1.2 }, { k: 'pose', pose: 'sit', dur: 1.0, look: 'down' },
      { k: 'walk', to: x + side * 110, speed: 1.0 }, { k: 'pose', pose: 'loaf', dur: 3.4, look: 'up', roll: true, paw: 'up' },
      { k: 'pose', pose: 'sit', dur: 1.2, look: 'fwd' }, { k: 'do', f: () => this.wander(env) });
  }
  private giftBox(env: CatEnv, g: CatEnv['gifts'][0]) {
    const side = this.x < g.x ? -1 : 1;
    this.q.push({ k: 'walk', to: g.x + side * 34 }, { k: 'turn', dir: (-side) as 1 | -1 }, { k: 'pose', pose: 'crouch', dur: 1.2, look: 'fwd' },
      { k: 'walk', to: g.x + side * 22, speed: 0.4 }, { k: 'pose', pose: 'stand', dur: 1.1, look: 'down', tilt: 0.3, paw: 'look' },
      { k: 'do', f: () => { g.open = 1; g.cat = true; } },
      { k: 'jump', x: g.x, y: 0, perch: null, dur: 0.55 },
      { k: 'do', f: () => env.sfx('pop') },
      { k: 'pose', pose: 'box', dur: rnd(9, 15), look: 'around' },
      { k: 'jump', x: g.x - side * 40, y: 0, perch: null, dur: 0.55 },
      { k: 'do', f: () => { g.cat = false; this.wear = { hat: true, scarf: true }; this.wearT = 60; } },
      { k: 'pose', pose: 'sit', dur: 1.5, look: 'fwd' });
  }
  private intoPile(env: CatEnv, p: CatEnv['piles'][0]) {
    p.used = true;
    const side = this.x < p.x ? -1 : 1;
    this.q.push({ k: 'walk', to: p.x + side * 46 }, { k: 'turn', dir: (-side) as 1 | -1 }, { k: 'pose', pose: 'crouch', dur: 0.5, look: 'fwd' },
      { k: 'jump', x: p.x, y: 0, perch: null, dur: 0.5 },
      { k: 'do', f: () => { this.hidden = true; env.sfx('pop'); } },
      { k: 'pose', pose: 'sit', dur: rnd(3, 5), look: 'fwd' },
      { k: 'do', f: () => { this.hidden = false; } },
      { k: 'pose', pose: 'crouch', dur: 0.9, wiggle: true },
      { k: 'pose', pose: 'sit', dur: 1.2, look: 'fwd' });
  }
  private hug(env: CatEnv, m: CatEnv['men'][0]) {
    const side = this.x < m.x ? -1 : 1;
    const x = m.x + side * (m.h * 0.22 + 14);
    if (!env.freeX(x)) return this.wander(env);
    this.q.push({ k: 'walk', to: x }, { k: 'turn', dir: (-side) as 1 | -1 }, { k: 'pose', pose: 'sit', dur: 0.7, look: 'up' },
      { k: 'pose', pose: 'stand', dur: 2.6, paw: 'hug', hearts: true, tilt: 0.25 },
      { k: 'pose', pose: 'sit', dur: 3, look: 'fwd' });
  }
  private hunt(env: CatEnv) {
    this.q = []; this.cur = null; this.t = 0;
    const mx = () => env.mouse.x;
    this.q.push({ k: 'pose', pose: 'sit', dur: 0.8, look: 'mouse' }, { k: 'pose', pose: 'crouch', dur: 1.1, look: 'mouse', wiggle: true },
      { k: 'do', f: () => { this.dir = mx() > this.x ? 1 : -1; const tx = Math.max(40, Math.min(env.W - 40, this.x + Math.max(-140, Math.min(140, mx() - this.x)))); this.q.unshift({ k: 'jump', x: tx, y: 0, perch: this.perch, dur: 0.45 }); } },
      { k: 'pose', pose: 'stand', dur: 1.2, look: 'down', paw: 'look', tilt: 0.3 },
      { k: 'turn', dir: (this.dir * -1) as 1 | -1 }, { k: 'pose', pose: 'sit', dur: 2.2, look: 'away' });
  }

  // ---------- step ----------
  step(dt: number, env: CatEnv) {
    if (!this.enabled) return;
    if (this.wearT > 0 && (this.wearT -= dt) <= 0) this.wear = { hat: false, scarf: false };
    const k = env.k;
    // the window it sits on was moved, minimised or closed → it drops down
    if (this.perch && this.cur?.k !== 'jump') {
      const y = env.winTop(this.perch, this.x);
      if (y === null) { this.perch = null; this.q = []; this.cur = { k: 'jump', x: this.x, y: 0, perch: null, dur: 0.6 }; this.jumpFrom = { x: this.x, y: this.y }; this.t = 0; }
      else this.y = y;
    } else if (!this.perch && this.cur?.k !== 'jump' && this.pose !== 'box') this.y = env.floor(this.x);

    // cursor nearby → hunting (unless asleep, busy jumping or calm)
    this.huntCool -= dt;
    const m = env.mouse, near = Math.abs(m.x - this.x) < 230 * k / 1.6 && m.y < this.y + 10 && m.y > this.y - 200 * k / 1.6 && performance.now() - m.t < 1500;
    if (!this.calm && near && this.huntCool <= 0 && this.pose !== 'sleep' && this.pose !== 'box' && this.cur?.k !== 'jump') { this.huntCool = rnd(18, 30); this.hunt(env); }

    if (!this.cur) { if (!this.q.length) this.plan(env); this.cur = this.q.shift() ?? null; this.t = 0; if (!this.cur) return; }
    const a = this.cur; this.t += dt;
    let done = false;
    if (a.k === 'walk') {
      this.pose = 'walk';
      const d = a.to - this.x, sp = 55 * k * (a.speed ?? 1);
      this.dir = d >= 0 ? 1 : -1;
      if (Math.abs(d) <= sp * dt) { this.x = a.to; done = true; } else this.x += Math.sign(d) * sp * dt;
      if (this.perch) { const w = env.windows.find((v) => v.id === this.perch); if (w) this.x = Math.max(w.x + 8, Math.min(w.x + w.w - 8, this.x)); if (w && (this.x === w.x + 8 || this.x === w.x + w.w - 8)) done = true; }
    } else if (a.k === 'pose') {
      this.pose = a.pose; done = this.t >= a.dur;
      if (a.hearts && Math.random() < dt * 5) this.hearts.push({ x: this.x + this.dir * 10 * k + rnd(-6, 6), y: this.y - 40 * k, t: 0 });
      if (a.zzz && Math.random() < dt * 0.9) this.zzz.push({ x: this.x + this.dir * 8 * k, y: this.y - 18 * k, t: 0 });
    } else if (a.k === 'jump') {
      if (this.t <= dt) this.jumpFrom = { x: this.x, y: this.y };
      const dur = a.dur ?? 0.6, u = Math.min(1, this.t / dur);
      const ty = a.perch ? (env.winTop(a.perch, a.x) ?? env.floor(a.x)) : env.floor(a.x);
      this.pose = 'air'; this.dir = a.x >= this.jumpFrom.x ? 1 : (a.x < this.jumpFrom.x ? -1 : this.dir);
      this.x = this.jumpFrom.x + (a.x - this.jumpFrom.x) * u;
      const lift = Math.max(40 * k, (this.jumpFrom.y - ty) + 30 * k);
      this.y = this.jumpFrom.y + (ty - this.jumpFrom.y) * u - 4 * lift * u * (1 - u) * (ty < this.jumpFrom.y ? 1 : 0.6);
      if (u >= 1) { this.perch = a.perch; this.y = ty; done = true; }
    } else if (a.k === 'turn') { this.dir = a.dir; done = true; }
    else if (a.k === 'do') { a.f(); done = true; }
    if (done) this.cur = null;

    for (let i = this.hearts.length - 1; i >= 0; i--) { const h = this.hearts[i]; h.t += dt; h.y -= 22 * dt; if (h.t > 1.6) this.hearts.splice(i, 1); }
    for (let i = this.zzz.length - 1; i >= 0; i--) { const z = this.zzz[i]; z.t += dt; z.y -= 12 * dt; z.x += 6 * dt; if (z.t > 2.4) this.zzz.splice(i, 1); }
  }

  // ---------- drawing ----------
  draw(ctx: CanvasRenderingContext2D, now: number, env: CatEnv, giftColor?: string) {
    if (!this.enabled || this.hidden) return;
    const k = env.k, a = this.cur;
    const look = a && a.k === 'pose' ? a.look : undefined;
    const paw = a && a.k === 'pose' ? a.paw : undefined;
    const tilt = a && a.k === 'pose' ? a.tilt ?? 0 : 0;
    let lookX = 1, lookY = 0;
    if (look === 'up') lookY = -1; else if (look === 'down') lookY = 0.8;
    else if (look === 'around') lookX = Math.sin(now / 700) > 0 ? 1 : -0.4;
    else if (look === 'mouse') { lookX = Math.sign((env.mouse.x - this.x) * this.dir) || 1; lookY = Math.max(-1, Math.min(1, (env.mouse.y - (this.y - 30 * k)) / 120)); }
    else if (look === 'away') { lookX = -0.6; }
    ctx.save(); ctx.translate(this.x, this.y); ctx.scale(this.dir * k * 1.2, k * 1.2);
    // lying on its back, paws up, rocking a little while it plays with the bauble
    if (a && a.k === 'pose' && a.roll) { ctx.translate(0, -6); ctx.rotate(Math.PI + Math.sin(now / 420) * 0.18); ctx.translate(0, 6); }
    drawCat(ctx, this.pose, now, this.t, lookX, lookY, paw, tilt, !!(a && a.k === 'pose' && a.wiggle), giftColor);
    if (this.wear.hat || this.wear.scarf) drawWear(ctx, this.pose, this.wear);
    ctx.restore();
    ctx.fillStyle = '#ff6b8a';
    for (const h of this.hearts) { ctx.globalAlpha = Math.max(0, 1 - h.t / 1.6); heart(ctx, h.x, h.y, 5 * k / 1.6); }
    ctx.fillStyle = '#e8f0ff'; ctx.font = `bold ${Math.round(11 * k / 1.6)}px -apple-system, sans-serif`;
    for (const z of this.zzz) { ctx.globalAlpha = Math.max(0, 1 - z.t / 2.4); ctx.fillText('z', z.x, z.y); }
    ctx.globalAlpha = 1;
  }
}

function heart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.6, y - s * 1.4, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.6, y - s * 1.4, x + s * 1.6, y - s * 0.2, x, y + s * 0.9); ctx.fill();
}

// local units: cat about 30 long, standing height ~22; facing right; y=0 is the ground
const FUR = '#e9a560', FUR_D = '#c9803e', CREAM = '#fbe8cf', NOSE = '#e7768a';
function drawCat(ctx: CanvasRenderingContext2D, pose: Pose, now: number, t: number, lookX: number, lookY: number, paw: string | undefined, tilt: number, wiggle: boolean, giftColor?: string) {
  const tail = (x: number, y: number, curl: number) => {
    ctx.strokeStyle = FUR; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    const sw = Math.sin(now / 380) * 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 9, y - 4 + curl, x - 8 + sw, y - 14 + curl); ctx.stroke();
    ctx.strokeStyle = FUR_D; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x - 6, y - 4 + curl); ctx.lineTo(x - 4, y - 6 + curl); ctx.stroke();
  };
  const head = (x: number, y: number, closed = false) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt + lookY * 0.25);
    ctx.fillStyle = FUR;
    ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-5, -12); ctx.lineTo(-1, -6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(2, -6); ctx.lineTo(6, -12); ctx.lineTo(7, -3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = NOSE; ctx.beginPath(); ctx.moveTo(-4.5, -6); ctx.lineTo(-4, -10); ctx.lineTo(-2, -6.5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(3.5, -6.5); ctx.lineTo(5.5, -10); ctx.lineTo(5.8, -5.5); ctx.fill();
    ctx.fillStyle = FUR; ctx.beginPath(); ctx.ellipse(0, 0, 7.5, 6.5, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = CREAM; ctx.beginPath(); ctx.ellipse(2.4 * lookX, 2.5, 4.2, 3, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = FUR_D; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-1, -6.2); ctx.lineTo(-0.5, -3.5); ctx.moveTo(1.5, -6.4); ctx.lineTo(1.5, -3.6); ctx.stroke();
    const ex = 2.2 * lookX, ey = -0.6 + lookY * 1.2;
    ctx.fillStyle = '#2a2320';
    if (closed) { ctx.strokeStyle = '#2a2320'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(ex - 2.5, ey, 1.4, 0.2, Math.PI - 0.2); ctx.arc(ex + 2.8, ey, 1.4, 0.2, Math.PI - 0.2); ctx.stroke(); }
    else { ctx.beginPath(); ctx.ellipse(ex - 2.5, ey, 1.1, 1.5, 0, 0, 6.283); ctx.ellipse(ex + 2.8, ey, 1.1, 1.5, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(ex - 2.3, ey - 1, 0.6, 0.6); ctx.fillRect(ex + 3, ey - 1, 0.6, 0.6); }
    ctx.fillStyle = NOSE; ctx.beginPath(); ctx.moveTo(ex + 0.2, ey + 2.3); ctx.lineTo(ex - 0.8, ey + 1.6); ctx.lineTo(ex + 1.2, ey + 1.6); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 0.5;
    ctx.beginPath(); ctx.moveTo(ex + 3, ey + 2.4); ctx.lineTo(ex + 9, ey + 1.6); ctx.moveTo(ex + 3, ey + 3); ctx.lineTo(ex + 9, ey + 3.4); ctx.moveTo(ex - 2.5, ey + 2.4); ctx.lineTo(ex - 8, ey + 1.6); ctx.stroke();
    ctx.restore();
  };
  const leg = (x: number, y: number, len: number, ang = 0) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.strokeStyle = FUR; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, len); ctx.stroke();
    ctx.fillStyle = CREAM; ctx.beginPath(); ctx.ellipse(0.6, len, 2, 1.4, 0, 0, 6.283); ctx.fill();
    ctx.restore();
  };
  const stripes = (cx: number, cy: number, rx: number) => {
    ctx.strokeStyle = FUR_D; ctx.lineWidth = 1.3; ctx.beginPath();
    for (const dx of [-0.45, -0.1, 0.25]) { ctx.moveTo(cx + dx * rx * 2, cy - 5.5); ctx.lineTo(cx + dx * rx * 2 + 1, cy - 2.5); }
    ctx.stroke();
  };

  if (pose === 'walk') {
    const ph = now / 95;
    tail(-12, -10, -2);
    leg(-9, -7, 7, Math.sin(ph) * 0.5); leg(8, -7, 7, -Math.sin(ph) * 0.5);
    ctx.fillStyle = FUR; ctx.beginPath(); ctx.ellipse(0, -9, 13, 6, 0, 0, 6.283); ctx.fill(); stripes(0, -9, 13);
    ctx.fillStyle = CREAM; ctx.beginPath(); ctx.ellipse(2, -6, 8, 2.6, 0, 0, 6.283); ctx.fill();
    leg(-6, -7, 7, -Math.sin(ph) * 0.5); leg(11, -7, 7, Math.sin(ph) * 0.5);
    head(14, -15 - Math.abs(Math.sin(ph)) * 0.6);
  } else if (pose === 'sit' || pose === 'loaf') {
    ctx.fillStyle = FUR;
    ctx.strokeStyle = FUR; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    const sw = Math.sin(now / 500) * 2;
    ctx.beginPath(); ctx.moveTo(-6, -2); ctx.quadraticCurveTo(-16, -1, -12 + sw, 2); ctx.stroke(); // tail around
    ctx.beginPath(); ctx.ellipse(-1, -8, 9, 8.5, 0, 0, 6.283); ctx.fill(); stripes(-2, -8, 7);
    ctx.fillStyle = CREAM; ctx.beginPath(); ctx.ellipse(4, -9, 4, 6, 0.15, 0, 6.283); ctx.fill();
    ctx.fillStyle = CREAM; ctx.beginPath(); ctx.ellipse(4, -0.8, 2.4, 1.4, 0, 0, 6.283); ctx.ellipse(8, -0.8, 2.4, 1.4, 0, 0, 6.283); ctx.fill();
    if (pose === 'loaf') head(6, -13);
    else head(5, -19);
  } else if (pose === 'sleep') {
    const br = 1 + Math.sin(now / 900) * 0.035;
    ctx.save(); ctx.scale(1, br);
    ctx.fillStyle = FUR; ctx.beginPath(); ctx.ellipse(0, -6, 13, 6.5, 0, 0, 6.283); ctx.fill(); stripes(-2, -6, 10);
    ctx.strokeStyle = FUR; ctx.lineWidth = 3.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-11, -3); ctx.quadraticCurveTo(-6, 2, 8, 0.5); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.translate(9, -6); ctx.scale(0.95, 0.95);
    // head resting on the paws, eyes closed
    ctx.translate(0, 0);
    ctx.restore();
    const tt = tilt; tilt = 0.4; head(9, -7, true); tilt = tt;
  } else if (pose === 'crouch') {
    const wg = wiggle ? Math.sin(now / 55) * 1.4 : 0;
    tail(-13 + wg, -5, 4);
    ctx.fillStyle = FUR; ctx.beginPath(); ctx.ellipse(0 + wg * 0.3, -5, 13, 5, -0.12, 0, 6.283); ctx.fill(); stripes(0, -5, 12);
    leg(9, -4, 4, 0.6); leg(-9, -4, 4, -0.6);
    if (paw === 'swat') { ctx.save(); ctx.translate(12, -6); ctx.rotate(-0.9 + Math.sin(now / 60) * 0.5); leg(0, 0, 7); ctx.restore(); }
    head(15, -8);
  } else if (pose === 'stand') {
    // up on the hind legs, front paws doing something
    tail(-6, -4, 2);
    leg(-2, -6, 6, 0.1); leg(3, -6, 6, -0.1);
    ctx.fillStyle = FUR; ctx.beginPath(); ctx.ellipse(1, -14, 6.5, 10, 0.12, 0, 6.283); ctx.fill();
    ctx.fillStyle = CREAM; ctx.beginPath(); ctx.ellipse(3.5, -14, 3.4, 7, 0.12, 0, 6.283); ctx.fill();
    const p = paw ?? 'up';
    const ang = p === 'scratch' ? -2.2 + Math.sin(now / 70) * 0.35
      : p === 'tap' ? -1.9 + (Math.sin(t * 9) > 0.6 ? -0.5 : 0)
      : p === 'swat' ? -2.4 + Math.sin(now / 50) * 0.7
      : p === 'hug' ? -1.25
      : p === 'look' ? -2.6
      : -2.7 + Math.sin(now / 160) * 0.2;
    ctx.save(); ctx.translate(5, -20); ctx.rotate(ang); leg(0, 0, 9); ctx.restore();
    ctx.save(); ctx.translate(3, -19); ctx.rotate(p === 'hug' ? -1.45 : -0.9); leg(0, 0, 8); ctx.restore();
    head(4, -27);
  } else if (pose === 'air') {
    tail(-13, -10, -6);
    ctx.fillStyle = FUR; ctx.beginPath(); ctx.ellipse(0, -12, 14, 5.5, -0.15, 0, 6.283); ctx.fill(); stripes(0, -12, 12);
    leg(10, -12, 7, -1.1); leg(-10, -10, 7, 1.1);
    head(15, -17);
  } else if (pose === 'box') {
    // only the head and the front paws over the edge of an open present
    head(0, -26 + Math.sin(now / 900) * 0.6);
    ctx.fillStyle = CREAM; ctx.beginPath(); ctx.ellipse(-5, -20.5, 2.6, 1.6, 0, 0, 6.283); ctx.ellipse(5, -20.5, 2.6, 1.6, 0, 0, 6.283); ctx.fill();
    if (giftColor) { /* the box itself is drawn in front by the scene */ }
  }
}

// Santa hat and a knitted scarf, worn on the head and neck (our own simple shapes)
function drawWear(ctx: CanvasRenderingContext2D, pose: Pose, wear: { hat: boolean; scarf: boolean }) {
  const [hx, hy] = pose === 'loaf' ? [6, -13] : pose === 'stand' ? [4, -27] : pose === 'crouch' ? [15, -8]
    : pose === 'air' ? [15, -17] : pose === 'box' ? [0, -26] : pose === 'sleep' ? [9, -7] : [5, -19];
  if (wear.scarf) {
    ctx.fillStyle = '#2f8f8a'; ctx.fillRect(hx - 6, hy + 4, 12, 3);
    ctx.fillStyle = '#f4efe6'; ctx.fillRect(hx - 6, hy + 4, 3, 3); ctx.fillRect(hx + 0, hy + 4, 3, 3);
    ctx.fillStyle = '#2f8f8a'; ctx.fillRect(hx + 3, hy + 7, 3, 5);
  }
  if (wear.hat) {
    ctx.fillStyle = '#d4343a'; ctx.beginPath(); ctx.moveTo(hx - 5, hy - 5); ctx.quadraticCurveTo(hx - 2, hy - 13, hx + 4, hy - 17); ctx.quadraticCurveTo(hx + 6, hy - 9, hx + 5, hy - 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(hx, hy - 5, 6, 2.2, 0, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(hx + 4, hy - 17, 1.8, 0, 6.283); ctx.fill();
  }
}
