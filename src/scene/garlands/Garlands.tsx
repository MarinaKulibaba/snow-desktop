import { useRef, useState } from 'react';
import { SCENE_H, SCENE_W } from '../config';
import { setState, uid, useScene, type Garland } from '../../state/store';
import { setUi, useUi } from '../../state/ui';
import { toScene } from '../view';
import { sfx } from '../../audio/ambient';

// Strings of lights hung between any two points of the scene.
// Garland mode: drag from one end to the other; click an existing string to take it down.

export const GARLAND_COLORS: Record<string, { label: string; c: string[] }> = {
  warm: { label: 'Теплі', c: ['#ffd38a', '#ffc46b'] },
  multi: { label: 'Кольорові', c: ['#ff5a5a', '#ffd166', '#6fd3ff', '#8cff9e', '#ff8ad8'] },
  blue: { label: 'Крижані', c: ['#a6dcff', '#e8f6ff'] },
  red: { label: 'Червоно-золоті', c: ['#ff4d4d', '#ffc857'] },
};
const ALL = [...new Set(Object.values(GARLAND_COLORS).flatMap((g) => g.c))];
const gid = (c: string) => 'gl' + c.slice(1);

function curve(a: [number, number], b: [number, number]) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const sag = 30 + len * 0.1;
  const pt = (u: number): [number, number] => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + sag * 4 * u * (1 - u)];
  return { len, pt };
}

function Strand({ g, ghost }: { g: Pick<Garland, 'a' | 'b' | 'color'>; ghost?: boolean }) {
  const { len, pt } = curve(g.a, g.b);
  if (len < 20) return null;
  const n = Math.max(3, Math.round(len / 46));
  const cols = GARLAND_COLORS[g.color]?.c ?? GARLAND_COLORS.warm.c;
  const d = Array.from({ length: 41 }, (_, i) => pt(i / 40)).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  return (
    <g opacity={ghost ? 0.75 : 1}>
      <path d={d} stroke="#1d1b24" strokeWidth="3.2" fill="none" />
      {Array.from({ length: n - 1 }, (_, k) => {
        const [x, y] = pt((k + 1) / n);
        const c = cols[k % cols.length];
        return (
          <g key={k}>
            <circle cx={x} cy={y + 13} r="30" fill={`url(#${gid(c)})`} className="twinkle" style={{ animationDelay: `${-((k * 0.53) % 2.4)}s` }} />
            <rect x={x - 4} y={y} width="8" height="7" rx="2" fill="#2a2731" />
            <ellipse cx={x} cy={y + 14} rx="6" ry="9" fill={c} />
            <ellipse cx={x - 2} cy={y + 10} rx="2" ry="3" fill="rgba(255,255,255,.7)" />
          </g>
        );
      })}
    </g>
  );
}

export function Garlands() {
  const list = useScene((s) => s.garlands);
  return (
    <svg className="layer-svg layer-svg--none" width={SCENE_W} height={SCENE_H} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} aria-hidden>
      <defs>
        {ALL.map((c) => (
          <radialGradient key={c} id={gid(c)}>
            <stop offset="0" stopColor={c} stopOpacity=".75" />
            <stop offset="0.4" stopColor={c} stopOpacity=".25" />
            <stop offset="1" stopColor={c} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      {list.map((g) => <Strand key={g.id} g={g} />)}
      <GhostStrand />
    </svg>
  );
}

// preview while dragging (state lives in the overlay below)
let ghostSet: (g: { a: [number, number]; b: [number, number] } | null) => void = () => {};
function GhostStrand() {
  const [g, setG] = useState<{ a: [number, number]; b: [number, number] } | null>(null);
  const color = useUi((u) => u.garlandColor);
  ghostSet = setG;
  return g ? <Strand g={{ ...g, color }} ghost /> : null;
}

function distToStrand(g: Garland, x: number, y: number) {
  const { pt } = curve(g.a, g.b);
  let best = Infinity;
  for (let i = 0; i <= 40; i++) { const [px, py] = pt(i / 40); best = Math.min(best, Math.hypot(px - x, py - y - 8)); }
  return best;
}

// Full-screen capture surface while the garland tool is active.
export function GarlandTool() {
  const mode = useUi((u) => u.mode);
  const color = useUi((u) => u.garlandColor);
  const start = useRef<[number, number] | null>(null);
  if (mode !== 'garland') return null;
  return (
    <>
      <div
        className="garland-tool"
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture(e.pointerId);
          const p = toScene(e.clientX, e.clientY);
          start.current = [p.x, p.y];
        }}
        onPointerMove={(e) => {
          if (!start.current) return;
          const p = toScene(e.clientX, e.clientY);
          ghostSet({ a: start.current, b: [p.x, p.y] });
        }}
        onPointerUp={(e) => {
          const a = start.current;
          start.current = null;
          ghostSet(null);
          if (!a) return;
          const p = toScene(e.clientX, e.clientY);
          if (Math.hypot(p.x - a[0], p.y - a[1]) < 40) {
            // a click: take down the string under the cursor
            setState((s) => {
              const hit = s.garlands.find((g) => distToStrand(g, p.x, p.y) < 34);
              if (hit) sfx('off');
              return hit ? { garlands: s.garlands.filter((g) => g !== hit) } : {};
            });
            return;
          }
          setState((s) => ({ garlands: [...s.garlands, { id: uid(), a, b: [p.x, p.y] as [number, number], color }].slice(-24) }));
          sfx('on');
        }}
      />
      <div className="toolbar" role="toolbar" aria-label="Гірлянди">
        <span className="toolbar__hint">Протягни від одного кінця до іншого · клік по гірлянді знімає її</span>
        <div className="toolbar__row">
          {Object.entries(GARLAND_COLORS).map(([k, v]) => (
            <button key={k} type="button" className={'swatch' + (color === k ? ' on' : '')} aria-pressed={color === k} onClick={() => setUi({ garlandColor: k })}>
              <span className="swatch__dots">{v.c.slice(0, 4).map((c, i) => <i key={i} style={{ background: c, boxShadow: `0 0 8px ${c}` }} />)}</span>
              {v.label}
            </button>
          ))}
          <button type="button" className="btn btn--accent" onClick={() => setUi({ mode: 'play' })}>Готово</button>
        </div>
      </div>
    </>
  );
}
