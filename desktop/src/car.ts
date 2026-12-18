// Our own little flying Christmas car (original design: a round cherry-red and cream retro car,
// a small decorated fir tied to the roof). It appears far away, glides over the rooftops,
// hovers over a house, opens its door — the yeti waves or a present drops out — and flies off into the clouds.

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

type Phase = 'approach' | 'hover' | 'open' | 'peek' | 'close' | 'leave';
type Spark = { x: number; y: number; vx: number; vy: number; t: number; c: string };
export type Drop = { x: number; y: number; vy: number; kind: 'gift' | 'ball'; color: string };

export class Car {
  phase: Phase = 'approach';
  t = 0;
  x = 0; y = 0; s = 0.25; dir: 1 | -1 = 1; alpha = 1;
  door = 0;          // 0 closed … 1 open
  peekWho: 'yeti' | 'gift';
  private from: { x: number; y: number };
  private to: { x: number; y: number };
  private away: { x: number; y: number };
  sparks: Spark[] = [];

  constructor(W: number, H: number, private onDrop: (d: Drop) => void, hover?: { x: number; y: number }) {
    const hx = hover ? hover.x : W * rnd(0.3, 0.7);
    this.from = { x: this.dir === 1 ? W * 0.06 : W * 0.94, y: H * 0.1 };
    this.to = { x: hx, y: hover ? hover.y : H * rnd(0.26, 0.34) };
    this.dir = hx > W / 2 ? 1 : -1; // come from the far side so the flight crosses the sky
    this.away = { x: this.dir === 1 ? W + 200 : -200, y: -H * 0.15 };
    this.x = this.from.x; this.y = this.from.y;
    this.peekWho = Math.random() < 0.5 ? 'yeti' : 'gift';
  }

  /** returns false when it has gone */
  step(dt: number, unit: number): boolean {
    this.t += dt;
    const P = this.phase;
    if (P === 'approach') {
      const e = ease(this.t / 4.2);
      this.x = this.from.x + (this.to.x - this.from.x) * e;
      this.y = this.from.y + (this.to.y - this.from.y) * e + Math.sin(this.t * 2.2) * 6 * (1 - e);
      this.s = 0.25 + 0.75 * e;
      if (this.t >= 4.2) this.next('hover');
    } else if (P === 'hover') {
      this.y = this.to.y + Math.sin(this.t * 3) * 3;
      if (this.t > 0.8) this.next('open');
    } else if (P === 'open') {
      this.door = ease(this.t / 0.45);
      this.y = this.to.y + Math.sin(this.t * 3) * 3;
      if (this.t > 0.45) {
        this.next('peek');
        if (this.peekWho === 'gift') {
          const cols = ['#d94a4a', '#3f8fd8', '#e0b04a', '#8a5ad0', '#3a9a5a'];
          this.onDrop({ x: this.x + this.dir * 6 * unit, y: this.y + 6 * unit, vy: -60, kind: 'gift', color: cols[Math.floor(Math.random() * cols.length)] });
        }
      }
    } else if (P === 'peek') {
      this.y = this.to.y + Math.sin(this.t * 3) * 3;
      if (this.t > 1.8) this.next('close');
    } else if (P === 'close') {
      this.door = 1 - ease(this.t / 0.4);
      if (this.t > 0.4) this.next('leave');
    } else if (P === 'leave') {
      const e = ease(this.t / 3.4) ** 1.4;
      this.x = this.to.x + (this.away.x - this.to.x) * e;
      this.y = this.to.y + (this.away.y - this.to.y) * e;
      this.s = 1 - 0.55 * e;
      this.alpha = 1 - ease((this.t - 2.4) / 1);
      if (this.t > 3.4) return false;
    }
    // sparkle trail and, now and then, a bauble slipping off the little tree
    if (Math.random() < dt * 30) {
      const cs = ['#fff6c8', '#ffd86b', '#ffffff', '#bfe3ff'];
      this.sparks.push({ x: this.x - this.dir * 34 * unit * this.s, y: this.y + rnd(-4, 6) * unit * this.s, vx: -this.dir * rnd(10, 40), vy: rnd(10, 40), t: 0, c: cs[Math.floor(Math.random() * 4)] });
    }
    if ((P === 'approach' || P === 'leave') && Math.random() < dt * 0.12)
      this.onDrop({ x: this.x - this.dir * 8 * unit * this.s, y: this.y - 28 * unit * this.s, vy: -20, kind: 'ball', color: Math.random() < 0.5 ? '#e04848' : '#e8b84a' });
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.t > 1.4) this.sparks.splice(i, 1);
    }
    return true;
  }

  private next(p: Phase) { this.phase = p; this.t = 0; }

  draw(ctx: CanvasRenderingContext2D, now: number, unit: number) {
    for (const p of this.sparks) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / 1.4) * this.alpha;
      ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 1.8 * unit * this.s + 0.6, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = this.alpha;
    ctx.save();
    ctx.translate(this.x, this.y);
    const k = unit * this.s;
    ctx.scale(this.dir * k, k);
    const tilt = this.phase === 'approach' ? -0.05 : this.phase === 'leave' ? -0.12 : Math.sin(now / 600) * 0.03;
    ctx.rotate(tilt);
    drawCar(ctx, now, this.door, this.phase === 'peek' && this.peekWho === 'yeti' ? this.t : -1);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

// car in local units: ~90 long, wheels at y≈+14, facing right
function drawCar(ctx: CanvasRenderingContext2D, now: number, door: number, peekT: number) {
  const RED = '#7fc4ec', RED_D = '#4f94c4', CREAM = '#f6ead2', CHROME = '#dfe4ea';
  // soft glow under the car while it flies
  const g = ctx.createRadialGradient(0, 22, 2, 0, 22, 40);
  g.addColorStop(0, 'rgba(255,240,200,.35)'); g.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 22, 46, 12, 0, 0, 6.283); ctx.fill();

  // the little fir on the roof, tied with a ribbon, swaying
  ctx.save(); ctx.translate(-8, -24); ctx.rotate(Math.sin(now / 420) * 0.08);
  ctx.fillStyle = '#6b4226'; ctx.fillRect(-1.5, -3, 3, 4);
  ctx.fillStyle = '#2f7a4c';
  for (const [b, t, w] of [[-2, -14, 10], [-8, -20, 8], [-13, -25, 5.5]] as const) { ctx.beginPath(); ctx.moveTo(-w, b); ctx.lineTo(0, t); ctx.lineTo(w, b); ctx.closePath(); ctx.fill(); }
  const cols = ['#ffd86b', '#ff6b6b', '#7fd0ff', '#9cff9c'];
  for (let i = 0; i < 7; i++) {
    const yy = -4 - i * 3.1, xx = ((i % 2) * 2 - 1) * (8 - i) * 0.8;
    ctx.globalAlpha *= 1; ctx.fillStyle = cols[i % 4];
    const on = 0.5 + 0.5 * Math.sin(now / 200 + i * 1.9);
    ctx.save(); ctx.globalAlpha = Math.max(0.25, on); ctx.beginPath(); ctx.arc(xx, yy, 1.3, 0, 6.283); ctx.fill(); ctx.restore();
  }
  ctx.fillStyle = '#ffd86b'; ctx.beginPath(); ctx.arc(0, -26, 2, 0, 6.283); ctx.fill();
  ctx.restore();
  ctx.fillStyle = RED_D; ctx.fillRect(-20, -25, 24, 2.5); // ribbon over the roof

  // body: rounded lower half red, cabin cream
  ctx.fillStyle = CREAM;
  ctx.beginPath(); ctx.moveTo(-26, -2); ctx.quadraticCurveTo(-24, -24, -6, -24); ctx.lineTo(10, -24); ctx.quadraticCurveTo(24, -24, 28, -2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#bfe0f0'; // windows
  ctx.beginPath(); ctx.moveTo(-21, -4); ctx.quadraticCurveTo(-19, -20, -7, -20); ctx.lineTo(-3, -20); ctx.lineTo(-3, -4); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(1, -4); ctx.lineTo(1, -20); ctx.lineTo(10, -20); ctx.quadraticCurveTo(21, -20, 23, -4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(4, -18, 3, 10);
  ctx.fillStyle = RED;
  ctx.beginPath(); ctx.moveTo(-44, 2); ctx.quadraticCurveTo(-44, -8, -30, -6); ctx.lineTo(34, -6); ctx.quadraticCurveTo(46, -6, 46, 4); ctx.quadraticCurveTo(46, 14, 36, 14); ctx.lineTo(-36, 14); ctx.quadraticCurveTo(-44, 14, -44, 2); ctx.fill();
  ctx.fillStyle = CHROME; ctx.fillRect(-46, 9, 8, 4); ctx.fillRect(38, 9, 9, 4); ctx.fillRect(-30, 2, 64, 1.6);
  // headlight + beam
  const beam = ctx.createLinearGradient(46, 0, 110, 0);
  beam.addColorStop(0, 'rgba(255,236,180,.5)'); beam.addColorStop(1, 'rgba(255,236,180,0)');
  ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(44, -2); ctx.lineTo(110, -14); ctx.lineTo(110, 16); ctx.lineTo(44, 4); ctx.fill();
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(43, 0, 3.6, 0, 6.283); ctx.fill();
  ctx.fillStyle = '#ff8a7a'; ctx.beginPath(); ctx.arc(-43, 0, 2.4, 0, 6.283); ctx.fill();
  // wheels with white walls, slowly turning
  for (const wx of [-26, 28]) {
    ctx.fillStyle = '#2a2326'; ctx.beginPath(); ctx.arc(wx, 14, 8, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#f4f4f4'; ctx.beginPath(); ctx.arc(wx, 14, 5, 0, 6.283); ctx.fill();
    ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 1.2;
    const a = now / 700;
    ctx.beginPath(); ctx.moveTo(wx + Math.cos(a) * 4, 14 + Math.sin(a) * 4); ctx.lineTo(wx - Math.cos(a) * 4, 14 - Math.sin(a) * 4); ctx.stroke();
  }
  // passenger peeking out of the open door (the little yeti, waving)
  if (peekT >= 0) {
    const up = Math.min(1, peekT / 0.4) * (peekT > 1.4 ? Math.max(0, 1 - (peekT - 1.4) / 0.4) : 1);
    ctx.save(); ctx.translate(-12, -6 - 10 * up);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 6.283); ctx.arc(-5, -4, 4, 0, 6.283); ctx.arc(5, -5, 4, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#a9c4ea'; ctx.beginPath(); ctx.ellipse(1.5, 1, 4.8, 4, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#1d2433'; ctx.beginPath(); ctx.arc(-0.5, 0, 0.9, 0, 6.283); ctx.arc(3.5, 0, 0.9, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.save(); ctx.translate(8, -2); ctx.rotate(-1.2 + Math.sin(peekT * 12) * 0.5); ctx.beginPath(); ctx.ellipse(4, 0, 5, 2.6, 0, 0, 6.283); ctx.fill(); ctx.restore();
    ctx.restore();
  }
  // the door: hinged at its front edge, swings outwards
  ctx.save(); ctx.translate(-2, -6);
  const w = -24 * (1 - door * 1.5);
  ctx.fillStyle = door > 0.66 ? RED_D : RED;
  ctx.fillRect(Math.min(0, w), -1, Math.abs(w), 19);
  if (door < 0.66) { ctx.fillStyle = CHROME; ctx.fillRect(w * 0.8, 6, 4 * Math.sign(-w || 1), 1.6); }
  ctx.restore();
}

/** Things dropped from the car: presents land in the snow and stay for a while; baubles bounce once. */
export function drawGift(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string, open = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(30,30,60,.18)'; ctx.beginPath(); ctx.ellipse(0, 0, 15, 3, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = color; ctx.fillRect(-12, -20, 24, 20);
  ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(4, -20, 8, 20);
  ctx.fillStyle = '#f6ead2'; ctx.fillRect(-2, -20, 4, 20);
  if (open < 0.5) {
    ctx.fillStyle = color; ctx.fillRect(-14, -25, 28, 6);
    ctx.fillStyle = '#f6ead2'; ctx.fillRect(-2, -25, 4, 6);
    ctx.beginPath(); ctx.ellipse(-5, -28, 5, 3, -0.4, 0, 6.283); ctx.ellipse(5, -28, 5, 3, 0.4, 0, 6.283); ctx.fill();
  } else {
    ctx.save(); ctx.translate(-14, -20); ctx.rotate(-1.2); ctx.fillStyle = color; ctx.fillRect(0, -6, 28, 6); ctx.restore();
  }
  ctx.restore();
}
