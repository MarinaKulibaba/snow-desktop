import { memo, useEffect, useRef, useState } from 'react';
import { GROUND, inGround, depthScale } from '../config';
import { getState, setState, uid, useScene, type SnowmanSpec } from '../../state/store';
import { getUi, setUi, useUi } from '../../state/ui';
import { toScene } from '../view';
import * as G from '../ground/ground';
import { spray } from '../fx';
import { sfx } from '../../audio/ambient';
import { setTractorBlockers } from '../Tractor';
import { SnowmanSvg, DEFAULT_LOOK, stack } from './parts';

// Building snowmen with the cursor:
//   press on the snow and drag → a ball rolls and grows, picking up the snow under it
//   release → the ball stays; release the next ball over it → it is stacked (up to 3)
//   click a snowman → dress it; drag a snowman → move it

const MAX_MEN = 12;
const MIN_R = 34;
const MAX_R = 150;

type Roll = { x: number; y: number; r: number; rot: number };

const clip = `polygon(${GROUND.map(([x, y]) => `${x}px ${y}px`).join(',')})`;

function nearestStack(men: SnowmanSpec[], x: number, y: number) {
  let best: SnowmanSpec | null = null, bd = Infinity;
  for (const m of men) {
    if (m.balls.length >= 3) continue;
    const p = depthScale(m.y);
    const dx = Math.abs(m.x - x), dy = Math.abs(m.y - y);
    if (dx < m.balls[0] * p * 1.15 && dy < 110 && dx + dy < bd) { best = m; bd = dx + dy; }
  }
  return best;
}

export function Snowmen() {
  const men = useScene((s) => s.snowmen);
  const mode = useUi((u) => u.mode);
  const [roll, setRoll] = useState<Roll | null>(null);
  const rollRef = useRef<Roll | null>(null);
  const crunchT = useRef(0);

  useEffect(() => {
    setTractorBlockers(
      () => getState().snowmen.map((m) => ({ id: m.id, x: m.x, y: m.y, r: m.balls[0] * depthScale(m.y) })),
      knockSnowman,
    );
  }, []);

  const onDown = (e: React.PointerEvent) => {
    if (getUi().mode !== 'play' || e.button !== 0) return;
    const p = toScene(e.clientX, e.clientY);
    if (!inGround(p.x, p.y)) return;
    if (getUi().panel) setUi({ panel: null });
    (e.target as Element).setPointerCapture(e.pointerId);
    const r: Roll = { x: p.x, y: p.y, r: 18, rot: 0 };
    rollRef.current = r;
    setRoll({ ...r });
  };

  const onMove = (e: React.PointerEvent) => {
    const r = rollRef.current;
    if (!r) return;
    const p = toScene(e.clientX, e.clientY);
    if (!inGround(p.x, p.y)) return;
    const dx = p.x - r.x, dy = p.y - r.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return;
    // the ball grows with the snow it actually picks up
    const got = G.take(p.x, p.y, r.r * depthScale(p.y) * 0.7, 0.05 + dist * 0.004);
    r.r = Math.min(MAX_R, r.r + (0.012 + got * 0.08) * dist * (1 - r.r / (MAX_R + 30)));
    r.rot += (dx / (r.r * depthScale(p.y))) * 57;
    r.x = p.x; r.y = p.y;
    crunchT.current += dist;
    if (crunchT.current > 160) { crunchT.current = 0; sfx('crunch'); }
    setRoll({ ...r });
  };

  const onUp = () => {
    const r = rollRef.current;
    rollRef.current = null;
    setRoll(null);
    if (!r) return;
    const list = getState().snowmen;
    if (r.r < MIN_R) {
      spray(r.x, r.y - 10, 10, { r: 6, up: 150 });
      G.add(r.x, r.y, 50, 0.3);
      return;
    }
    const target = nearestStack(list, r.x, r.y);
    if (target) {
      const top = target.balls[target.balls.length - 1];
      const nr = Math.max(MIN_R * 0.7, Math.min(r.r, top * 0.86));
      const balls = [...target.balls, nr];
      const look = balls.length === 2 && target.balls.length === 1 ? DEFAULT_LOOK : {};
      setState({ snowmen: list.map((m) => (m.id === target.id ? { ...m, ...look, balls } : m)) });
      sfx('pop');
      spray(target.x, target.y - 200, 8, { r: 5, up: 120 });
      if (balls.length === 3) setUi({ panel: { snowman: target.id } });
      return;
    }
    if (list.length >= MAX_MEN) {
      G.add(r.x, r.y, 60, 0.5);
      return;
    }
    const m: SnowmanSpec = {
      id: uid(), x: r.x, y: r.y, balls: [r.r],
      hat: 'none', eyes: 'coal', nose: 'carrot', mouth: 'coal', buttons: 'coal', arms: 'twigs', scarf: 'none',
    };
    setState({ snowmen: [...list, m] });
    sfx('pop');
  };

  return (
    <>
      <div
        className={'ground-hit' + (mode === 'play' ? '' : ' ground-hit--off')}
        style={{ clipPath: clip }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
      {men.map((m) => (
        <Snowman key={m.id} m={m} />
      ))}
      {roll && (
        <svg
          className="sm-svg sm-svg--rolling"
          style={box(roll.x, roll.y, [roll.r], 10000)}
          viewBox={vb([roll.r])}
          aria-hidden
        >
          <SnowmanSvg s={{ ...DEFAULT_LOOK, balls: [roll.r] }} rolling={roll.rot} />
        </svg>
      )}
    </>
  );
}

// svg box around a snowman, in scene units, with perspective scale
function box(x: number, y: number, balls: number[], z?: number) {
  const p = depthScale(y);
  const R = balls[0];
  const w = R * 6, h = h0(balls);
  return {
    left: x - (w / 2) * p, top: y - (h - R * 0.5) * p, width: w * p, height: h * p,
    zIndex: z ?? Math.round(y),
  } as const;
}
function h0(balls: number[]) {
  const P = stack(balls);
  const t = P[P.length - 1];
  return -(t.y - t.r * 3.0) + balls[0] * 0.5;
}
function vb(balls: number[]) {
  const R = balls[0], w = R * 6, h = h0(balls);
  return `${-w / 2} ${-(h - R * 0.5)} ${w} ${h}`;
}

const LIFT = 90; // how high a picked-up snowman floats, scene units

const Snowman = memo(function Snowman({ m }: { m: SnowmanSpec }) {
  const selected = useUi((u) => typeof u.panel === 'object' && u.panel?.snowman === m.id);
  const [pos, setPos] = useState<{ x: number; y: number; tilt: number } | null>(null);
  const [back, setBack] = useState(false);
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number; moved: boolean; lx: number } | null>(null);
  const lifted = !!pos;
  const x = pos?.x ?? m.x, y = pos?.y ?? m.y;
  const okDrop = !pos || inGround(pos.x, pos.y);
  const b = box(x, y, m.balls, lifted ? 9000 : undefined);
  const p = depthScale(y);

  return (
    <>
      {lifted && (
        <div
          className={'lift-shadow' + (okDrop ? '' : ' lift-shadow--bad')}
          style={{ left: x - m.balls[0] * 1.1 * p, top: y - m.balls[0] * 0.2 * p, width: m.balls[0] * 2.2 * p, height: m.balls[0] * 0.4 * p, zIndex: 8999 }}
        />
      )}
      <svg
        className={'sm-svg' + (selected ? ' sm-svg--sel' : '') + (lifted ? ' sm-svg--lifted' : '') + (back ? ' sm-svg--back' : '')}
        style={{ ...b, top: b.top - (lifted ? LIFT * p : 0), transform: lifted ? `rotate(${pos!.tilt}deg)` : undefined }}
        viewBox={vb(m.balls)}
        role="button"
        aria-label="Сніговик: натисни, щоб одягти, або підніми й перенеси"
        onPointerDown={(e) => {
          if (getUi().mode !== 'play') return;
          e.stopPropagation();
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
          const q = toScene(e.clientX, e.clientY);
          drag.current = { sx: q.x, sy: q.y, ox: m.x, oy: m.y, moved: false, lx: q.x };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const q = toScene(e.clientX, e.clientY);
          if (!d.moved && Math.hypot(q.x - d.sx, q.y - d.sy) < 10) return;
          if (!d.moved) { d.moved = true; sfx('pop'); setBack(false); }
          // swing a little in the direction of motion, like something carried
          const vx = q.x - d.lx;
          d.lx = q.x;
          setPos((old) => ({ x: d.ox + q.x - d.sx, y: d.oy + q.y - d.sy, tilt: Math.max(-14, Math.min(14, (old?.tilt ?? 0) * 0.7 + vx * 0.25)) }));
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (!d) return;
          if (d.moved && pos) {
            if (inGround(pos.x, pos.y)) {
              setState((s) => ({ snowmen: s.snowmen.map((o) => (o.id === m.id ? { ...o, x: pos.x, y: pos.y } : o)) }));
              spray(pos.x, pos.y - 6, 10, { r: 5, up: 140, spread: m.balls[0] * p * 1.6 });
              sfx('crunch');
            } else {
              setBack(true); // not on the snow: float back to where it stood
            }
            setPos(null);
          } else if (!d.moved) {
            setUi({ panel: selected ? null : { snowman: m.id } });
          }
        }}
      >
        <SnowmanSvg s={m} shadow={!lifted} />
      </svg>
    </>
  );
});

// the tractor pushes a snowman over: it falls apart into the snow
export function knockSnowman(id: string, dir: number) {
  const m = getState().snowmen.find((o) => o.id === id);
  if (!m) return;
  const p = depthScale(m.y);
  stack(m.balls).forEach((b) => spray(m.x, m.y + b.y * p, 14, { r: 8, up: 260, vx: dir * 260, spread: b.r * p }));
  G.add(m.x + dir * 80, m.y, m.balls[0] * p * 1.5, 0.9);
  setState((s) => ({ snowmen: s.snowmen.filter((o) => o.id !== id) }));
  if (typeof getUi().panel === 'object' && getUi().panel && (getUi().panel as { snowman: string }).snowman === id) setUi({ panel: null });
}

// a snowball hit: the top ball breaks off; the last ball crumbles completely
export function hitSnowman(id: string, ball: number, dir: number) {
  const m = getState().snowmen.find((o) => o.id === id);
  if (!m) return;
  const p = depthScale(m.y);
  const P = stack(m.balls);
  const from = Math.min(ball, P.length - 1);
  for (let i = from; i < P.length; i++) spray(m.x, m.y + P[i].y * p, 22, { r: 9, up: 340, vx: dir * 200, spread: P[i].r * p * 1.4 });
  G.add(m.x + dir * 40, m.y, P[from].r * p * 1.3, 0.5);
  sfx('crunch');
  if (from === 0) {
    setState((s) => ({ snowmen: s.snowmen.filter((o) => o.id !== id) }));
    if (typeof getUi().panel === 'object' && getUi().panel) setUi({ panel: null });
  } else {
    setState((s) => ({ snowmen: s.snowmen.map((o) => (o.id === id ? { ...o, balls: o.balls.slice(0, from) } : o)) }));
  }
}

export function meltSnowman(id: string) {
  const m = getState().snowmen.find((o) => o.id === id);
  if (!m) return;
  const p = depthScale(m.y);
  spray(m.x, m.y - m.balls[0] * p, 40, { r: 7, up: 320, spread: m.balls[0] * p * 2 });
  G.add(m.x, m.y + 10, m.balls[0] * p * 1.4, 0.6);
  setState((s) => ({ snowmen: s.snowmen.filter((o) => o.id !== id) }));
  setUi({ panel: null });
}
