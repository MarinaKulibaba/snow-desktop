import { useId } from 'react';
import type { SnowmanSpec } from '../../state/store';

// Everything a snowman can wear, drawn as SVG in local units:
// ground contact at (0,0), up is negative y. Used for the scene and for the editor previews.

export type Opt = { id: string; label: string };

export const OPTIONS = {
  hat: [
    { id: 'none', label: 'Без' },
    { id: 'top', label: 'Циліндр' },
    { id: 'knit', label: "В'язана" },
    { id: 'bobble', label: 'З помпоном' },
    { id: 'wizard', label: 'Чарівника' },
    { id: 'santa', label: 'Ковпак' },
    { id: 'elf', label: 'Ельф' },
    { id: 'earmuffs', label: 'Навушники' },
    { id: 'antlers', label: 'Роги' },
    { id: 'bucket', label: 'Відро' },
  ],
  eyes: [
    { id: 'coal', label: 'Вуглинки' },
    { id: 'round', label: 'Круглі' },
    { id: 'happy', label: 'Щасливі' },
    { id: 'sleepy', label: 'Сонні' },
  ],
  nose: [
    { id: 'carrot', label: 'Морквина' },
    { id: 'long', label: 'Довга' },
    { id: 'button', label: 'Ґудзик' },
    { id: 'none', label: 'Без' },
  ],
  mouth: [
    { id: 'coal', label: 'Вуглинки' },
    { id: 'smile', label: 'Усмішка' },
    { id: 'o', label: 'Ой!' },
    { id: 'none', label: 'Без' },
  ],
  buttons: [
    { id: 'coal', label: 'Вуглинки' },
    { id: 'red', label: 'Червоні' },
    { id: 'gold', label: 'Золоті' },
    { id: 'none', label: 'Без' },
  ],
  arms: [
    { id: 'twigs', label: 'Гілочки' },
    { id: 'mittens', label: 'Рукавички' },
    { id: 'broom', label: 'Мітла' },
    { id: 'wand', label: 'Паличка' },
    { id: 'none', label: 'Без' },
  ],
  scarf: [
    { id: 'none', label: 'Без' },
    { id: 'red', label: 'Червоний' },
    { id: 'stripe', label: 'Смугастий' },
    { id: 'green', label: 'Зелений' },
    { id: 'blue', label: 'Синій' },
    { id: 'bow', label: 'Метелик' },
  ],
} satisfies Record<string, Opt[]>;

export const DEFAULT_LOOK = {
  hat: 'knit', eyes: 'coal', nose: 'carrot', mouth: 'coal', buttons: 'coal', arms: 'twigs', scarf: 'red',
};

export function stack(balls: number[]) {
  const out: { y: number; r: number }[] = [];
  let y = 0;
  balls.forEach((r, i) => {
    y -= i === 0 ? r : r * 0.8;
    out.push({ y, r });
    y -= r * 0.8;
  });
  return out;
}

const SCARF: Record<string, [string, string]> = {
  red: ['#c42f2a', '#f3dfc6'],
  stripe: ['#7d1a26', '#e2b347'],
  green: ['#2f6b45', '#efe2b5'],
  blue: ['#2c4f96', '#dbe7ff'],
};

export function SnowmanSvg({ s, rolling, shadow = true }: { s: Omit<SnowmanSpec, 'id' | 'x' | 'y'>; rolling?: number; shadow?: boolean }) {
  const u = useId().replace(/:/g, '');
  const P = stack(s.balls);
  const top = P[P.length - 1];
  const mid = P.length >= 2 ? P[P.length - 2] : null;
  const hasFace = P.length >= 2;
  const hx = 0, hy = top.y, hr = top.r;

  return (
    <g>
      <defs>
        <radialGradient id={`b${u}`} cx="0.36" cy="0.32" r="0.75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#eef0fb" />
          <stop offset="0.9" stopColor="#b9bde0" />
          <stop offset="1" stopColor="#9aa0cf" />
        </radialGradient>
        <linearGradient id={`w${u}`} x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="rgba(255,196,120,.38)" />
          <stop offset="0.35" stopColor="rgba(255,196,120,0)" />
        </linearGradient>
        <linearGradient id={`c${u}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffa040" /><stop offset="1" stopColor="#d4601b" />
        </linearGradient>
      </defs>
      {shadow && <ellipse cx="6" cy="2" rx={P[0].r * 1.15} ry={P[0].r * 0.2} fill="rgba(40,46,100,.32)" />}

      {/* arms go behind the body */}
      {mid && s.arms !== 'none' && <Arms cx={0} cy={mid.y} r={mid.r} kind={s.arms} />}

      {P.map((b, i) => (
        <g key={i}>
          <circle cx={0} cy={b.y} r={b.r} fill={`url(#b${u})`} />
          <circle cx={0} cy={b.y} r={b.r} fill={`url(#w${u})`} />
          {rolling !== undefined && i === 0 && (
            <g transform={`rotate(${rolling} 0 ${b.y})`} opacity=".35">
              <path d={`M${-b.r * 0.6} ${b.y - b.r * 0.2} q${b.r * 0.3} ${-b.r * 0.2} ${b.r * 0.6} 0 M${-b.r * 0.2} ${b.y + b.r * 0.45} q${b.r * 0.3} ${-b.r * 0.15} ${b.r * 0.55} 0 M${b.r * 0.1} ${b.y - b.r * 0.6} q${b.r * 0.2} ${b.r * 0.1} ${b.r * 0.35} 0`} stroke="#9aa0cf" strokeWidth={Math.max(2, b.r * 0.05)} fill="none" strokeLinecap="round" />
            </g>
          )}
        </g>
      ))}

      {/* buttons */}
      {mid && s.buttons !== 'none' &&
        [-0.42, 0, 0.42].map((k, i) => (
          <circle
            key={i}
            cx={mid.r * 0.04 * i}
            cy={mid.y + k * mid.r}
            r={mid.r * 0.085}
            fill={s.buttons === 'red' ? '#c62f2c' : s.buttons === 'gold' ? '#e8b64a' : '#24222c'}
            stroke={s.buttons === 'coal' ? 'none' : 'rgba(0,0,0,.25)'}
            strokeWidth={mid.r * 0.02}
          />
        ))}

      {/* scarf / bow tie at the neck */}
      {mid && s.scarf !== 'none' && (s.scarf === 'bow' ? <Bow x={0} y={hy + hr * 0.86} r={hr} /> : <Scarf x={0} y={hy + hr * 0.82} r={hr} c={SCARF[s.scarf]} />)}

      {hasFace && (
        <>
          <Eyes kind={s.eyes} x={hx} y={hy} r={hr} />
          <Mouth kind={s.mouth} x={hx} y={hy} r={hr} />
          <Nose kind={s.nose} x={hx} y={hy} r={hr} grad={`c${u}`} />
          <circle cx={hx - hr * 0.48} cy={hy + hr * 0.12} r={hr * 0.13} fill="rgba(255,120,120,.22)" />
          <circle cx={hx + hr * 0.52} cy={hy + hr * 0.12} r={hr * 0.13} fill="rgba(255,120,120,.22)" />
        </>
      )}
      {hasFace && s.hat !== 'none' && <Hat kind={s.hat} x={hx} y={hy} r={hr} />}
    </g>
  );
}

function Eyes({ kind, x, y, r }: { kind: string; x: number; y: number; r: number }) {
  const ex = r * 0.3, ey = y - r * 0.18;
  if (kind === 'round')
    return (
      <g>
        {[-1, 1].map((k) => (
          <g key={k}>
            <circle cx={x + k * ex} cy={ey} r={r * 0.15} fill="#fff" stroke="#2a2730" strokeWidth={r * 0.03} />
            <circle cx={x + k * ex + r * 0.03} cy={ey + r * 0.02} r={r * 0.085} fill="#24222c" />
            <circle cx={x + k * ex + r * 0.06} cy={ey - r * 0.02} r={r * 0.03} fill="#fff" />
          </g>
        ))}
      </g>
    );
  if (kind === 'happy' || kind === 'sleepy')
    return (
      <g stroke="#24222c" strokeWidth={r * 0.06} strokeLinecap="round" fill="none">
        {[-1, 1].map((k) => (
          <path key={k} d={kind === 'happy' ? `M${x + k * ex - r * 0.1} ${ey + r * 0.03} q${r * 0.1} ${-r * 0.14} ${r * 0.2} 0` : `M${x + k * ex - r * 0.1} ${ey} q${r * 0.1} ${r * 0.1} ${r * 0.2} 0`} />
        ))}
      </g>
    );
  return (
    <g fill="#24222c">
      <circle cx={x - ex} cy={ey} r={r * 0.085} className="blink" />
      <circle cx={x + ex} cy={ey} r={r * 0.085} className="blink" />
    </g>
  );
}

function Nose({ kind, x, y, r, grad }: { kind: string; x: number; y: number; r: number; grad: string }) {
  if (kind === 'none') return null;
  if (kind === 'button') return <circle cx={x + r * 0.04} cy={y + r * 0.02} r={r * 0.12} fill="#c62f2c" />;
  const L = kind === 'long' ? r * 1.15 : r * 0.62;
  return (
    <g>
      <path d={`M${x} ${y - r * 0.06} L${x + L} ${y + r * 0.06} L${x} ${y + r * 0.14} Z`} fill={`url(#${grad})`} />
      <path d={`M${x + L * 0.3} ${y - r * 0.02} l${r * 0.02} ${r * 0.08} M${x + L * 0.55} ${y + r * 0.01} l${r * 0.02} ${r * 0.06}`} stroke="#b04d14" strokeWidth={r * 0.02} />
    </g>
  );
}

function Mouth({ kind, x, y, r }: { kind: string; x: number; y: number; r: number }) {
  if (kind === 'none') return null;
  if (kind === 'smile')
    return <path d={`M${x - r * 0.32} ${y + r * 0.28} q${r * 0.32} ${r * 0.3} ${r * 0.64} 0`} stroke="#24222c" strokeWidth={r * 0.06} strokeLinecap="round" fill="none" />;
  if (kind === 'o') return <ellipse cx={x + r * 0.02} cy={y + r * 0.42} rx={r * 0.1} ry={r * 0.13} fill="#2b1d24" />;
  return (
    <g fill="#24222c">
      {[-2, -1, 0, 1, 2].map((i) => (
        <circle key={i} cx={x + i * r * 0.15} cy={y + r * 0.36 + Math.abs(i) * -r * 0.05 + (i === 0 ? r * 0.04 : 0)} r={r * 0.045} />
      ))}
    </g>
  );
}

function Scarf({ x, y, r, c }: { x: number; y: number; r: number; c: [string, string] }) {
  const w = r * 1.04;
  return (
    <g>
      <path d={`M${x - w} ${y - r * 0.05} Q${x} ${y + r * 0.32} ${x + w} ${y - r * 0.05} L${x + w * 0.96} ${y + r * 0.2} Q${x} ${y + r * 0.56} ${x - w * 0.96} ${y + r * 0.2} Z`} fill={c[0]} />
      <g className="sway" style={{ transformOrigin: `${x - w * 0.42}px ${y + r * 0.2}px` }}>
        <path d={`M${x - w * 0.56} ${y + r * 0.2} L${x - w * 0.24} ${y + r * 0.26} L${x - w * 0.34} ${y + r * 1.12} L${x - w * 0.7} ${y + r * 1.06} Z`} fill={c[0]} />
        <path d={`M${x - w * 0.6} ${y + r * 0.55} L${x - w * 0.3} ${y + r * 0.6} M${x - w * 0.64} ${y + r * 0.8} L${x - w * 0.32} ${y + r * 0.85}`} stroke={c[1]} strokeWidth={r * 0.07} />
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M${x - w * 0.68 + i * w * 0.1} ${y + r * 1.07} v${r * 0.14}`} stroke={c[0]} strokeWidth={r * 0.035} strokeLinecap="round" />
        ))}
      </g>
      {[-3, -1, 1, 3].map((i) => (
        <path key={i} d={`M${x + i * w * 0.22} ${y + r * (0.05 + Math.abs(i) * -0.02)} l${r * 0.05} ${r * 0.24}`} stroke={c[1]} strokeWidth={r * 0.06} />
      ))}
    </g>
  );
}

function Bow({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g fill="#b3202a">
      <path d={`M${x} ${y} L${x - r * 0.42} ${y - r * 0.2} L${x - r * 0.42} ${y + r * 0.2} Z M${x} ${y} L${x + r * 0.42} ${y - r * 0.2} L${x + r * 0.42} ${y + r * 0.2} Z`} />
      <circle cx={x} cy={y} r={r * 0.09} fill="#7e121b" />
      <circle cx={x - r * 0.25} cy={y - r * 0.02} r={r * 0.04} fill="#f4d6a0" />
      <circle cx={x + r * 0.25} cy={y + r * 0.03} r={r * 0.04} fill="#f4d6a0" />
    </g>
  );
}

function Arms({ cx, cy, r, kind }: { cx: number; cy: number; r: number; kind: string }) {
  const sw = Math.max(3, r * 0.07);
  const arm = (k: number, wave = false) => {
    const bx = cx + k * r * 0.82, by = cy - r * 0.15;
    const ex = bx + k * r * 0.95, ey = by - r * 0.62;
    return (
      <g key={k} className={wave ? 'wave' : undefined} style={wave ? { transformOrigin: `${bx}px ${by}px` } : undefined}>
        <path d={`M${bx} ${by} L${ex} ${ey} M${bx + k * r * 0.55} ${by - r * 0.36} l${k * r * 0.05} ${-r * 0.32} M${bx + k * r * 0.75} ${by - r * 0.49} l${k * r * 0.26} ${-r * 0.06}`} stroke="#5b3a26" strokeWidth={sw} strokeLinecap="round" fill="none" />
        {kind === 'mittens' && (
          <g fill="#c42f2a">
            <ellipse cx={ex} cy={ey} rx={r * 0.17} ry={r * 0.14} />
            <ellipse cx={ex - k * r * 0.12} cy={ey - r * 0.1} rx={r * 0.06} ry={r * 0.09} />
            <rect x={ex - r * 0.14 - (k > 0 ? r * 0.06 : -r * 0.0)} y={ey + r * 0.08} width={r * 0.24} height={r * 0.08} rx={r * 0.03} fill="#f3e6d2" />
          </g>
        )}
      </g>
    );
  };
  return (
    <g>
      {arm(-1)}
      {kind === 'broom' || kind === 'wand' ? (
        <g>
          {arm(1)}
          {kind === 'broom' ? (
            <g transform={`rotate(-14 ${cx + r * 1.75} ${cy - r * 0.77})`}>
              <path d={`M${cx + r * 1.75} ${cy - r * 2.1} V${cy + r * 1.3}`} stroke="#7a4b29" strokeWidth={sw * 1.2} strokeLinecap="round" />
              <path d={`M${cx + r * 1.75} ${cy + r * 1.05} l${-r * 0.34} ${r * 0.85} h${r * 0.68} Z`} fill="#d8a845" />
              <path d={`M${cx + r * 1.6} ${cy + r * 1.3} l-${r * 0.08} ${r * 0.55} M${cx + r * 1.75} ${cy + r * 1.3} v${r * 0.6} M${cx + r * 1.9} ${cy + r * 1.3} l${r * 0.08} ${r * 0.55}`} stroke="#a77a2a" strokeWidth={sw * 0.5} />
              <rect x={cx + r * 1.6} y={cy + r * 1.0} width={r * 0.3} height={r * 0.14} fill="#8e1f2f" />
            </g>
          ) : (
            <g>
              <path d={`M${cx + r * 1.77} ${cy - r * 0.77} l${r * 0.42} ${-r * 0.62}`} stroke="#3d2618" strokeWidth={sw * 0.9} strokeLinecap="round" />
              <g className="sparkle" style={{ transformOrigin: `${cx + r * 2.22}px ${cy - r * 1.45}px` }}>
                <path d={`M${cx + r * 2.22} ${cy - r * 1.7} l${r * 0.06} ${r * 0.19} l${r * 0.19} ${r * 0.06} l${-r * 0.19} ${r * 0.06} l${-r * 0.06} ${r * 0.19} l${-r * 0.06} ${-r * 0.19} l${-r * 0.19} ${-r * 0.06} l${r * 0.19} ${-r * 0.06} Z`} fill="#ffe08a" />
              </g>
            </g>
          )}
        </g>
      ) : (
        arm(1, true)
      )}
    </g>
  );
}

function Hat({ kind, x, y, r }: { kind: string; x: number; y: number; r: number }) {
  const t = y - r * 0.72;
  switch (kind) {
    case 'top':
      return (
        <g transform={`rotate(-8 ${x} ${t})`}>
          <ellipse cx={x} cy={t + r * 0.08} rx={r * 0.95} ry={r * 0.17} fill="#1e1a28" />
          <path d={`M${x - r * 0.56} ${t + r * 0.06} V${t - r * 0.98} Q${x} ${t - r * 1.08} ${x + r * 0.56} ${t - r * 0.98} V${t + r * 0.06} Z`} fill="#26212f" />
          <rect x={x - r * 0.56} y={t - r * 0.22} width={r * 1.12} height={r * 0.2} fill="#8e1f2f" />
          <circle cx={x + r * 0.3} cy={t - r * 0.12} r={r * 0.09} fill="#3a7a4a" />
          <circle cx={x + r * 0.4} cy={t - r * 0.08} r={r * 0.06} fill="#c62f2c" />
        </g>
      );
    case 'knit':
      return (
        <g transform={`rotate(-6 ${x} ${t})`}>
          <path d={`M${x - r * 0.82} ${t + r * 0.14} Q${x - r * 0.8} ${t - r * 0.95} ${x} ${t - r * 0.98} Q${x + r * 0.8} ${t - r * 0.95} ${x + r * 0.82} ${t + r * 0.14} Z`} fill="#b52c2b" />
          {[-4, -2, 0, 2, 4].map((i) => (
            <path key={i} d={`M${x + i * r * 0.15} ${t - r * 0.85 + Math.abs(i) * r * 0.06} V${t}`} stroke="#8a1c1f" strokeWidth={r * 0.05} />
          ))}
          <rect x={x - r * 0.9} y={t - r * 0.05} width={r * 1.8} height={r * 0.3} rx={r * 0.1} fill="#d6453c" />
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={`M${x - r * 0.8 + i * r * 0.2} ${t} v${r * 0.2}`} stroke="#a52425" strokeWidth={r * 0.05} />
          ))}
        </g>
      );
    case 'bobble':
      return (
        <g transform={`rotate(-6 ${x} ${t})`}>
          <path d={`M${x - r * 0.82} ${t + r * 0.14} Q${x - r * 0.85} ${t - r * 0.9} ${x} ${t - r * 0.9} Q${x + r * 0.85} ${t - r * 0.9} ${x + r * 0.82} ${t + r * 0.14} Z`} fill="#2d5c9e" />
          <path d={`M${x - r * 0.8} ${t - r * 0.35} Q${x} ${t - r * 0.48} ${x + r * 0.8} ${t - r * 0.35}`} stroke="#f2efe7" strokeWidth={r * 0.14} fill="none" />
          <rect x={x - r * 0.9} y={t - r * 0.05} width={r * 1.8} height={r * 0.28} rx={r * 0.1} fill="#f2efe7" />
          <circle cx={x} cy={t - r * 0.98} r={r * 0.26} fill="#f7f3ec" />
          <circle cx={x - r * 0.08} cy={t - r * 1.05} r={r * 0.1} fill="#fff" />
        </g>
      );
    case 'wizard':
      return (
        <g transform={`rotate(-10 ${x} ${t})`}>
          <ellipse cx={x} cy={t + r * 0.1} rx={r * 1.15} ry={r * 0.2} fill="#2a2350" />
          <path d={`M${x - r * 0.66} ${t + r * 0.08} Q${x - r * 0.2} ${t - r * 1.2} ${x + r * 0.5} ${t - r * 2.1} Q${x + r * 0.2} ${t - r * 1.1} ${x + r * 0.66} ${t + r * 0.08} Z`} fill="#352b6a" />
          <path d={`M${x - r * 0.62} ${t - r * 0.08} Q${x} ${t - r * 0.2} ${x + r * 0.62} ${t - r * 0.08}`} stroke="#d6a84a" strokeWidth={r * 0.1} fill="none" />
          {[[-0.15, -0.6, 0.11], [0.2, -1.1, 0.08], [0.05, -0.32, 0.06]].map(([a, b, c], i) => (
            <path key={i} d={`M${x + a * r} ${t + (b - c) * r} l${c * r * 0.3} ${c * r * 0.7} l${c * r * 0.7} ${c * r * 0.3} l${-c * r * 0.7} ${c * r * 0.3} l${-c * r * 0.3} ${c * r * 0.7} l${-c * r * 0.3} ${-c * r * 0.7} l${-c * r * 0.7} ${-c * r * 0.3} l${c * r * 0.7} ${-c * r * 0.3} Z`} fill="#f3d77a" />
          ))}
        </g>
      );
    case 'santa':
      return (
        <g transform={`rotate(-6 ${x} ${t})`}>
          <path d={`M${x - r * 0.8} ${t + r * 0.1} Q${x - r * 0.4} ${t - r * 1.2} ${x + r * 0.4} ${t - r * 1.0} Q${x + r * 0.9} ${t - r * 0.86} ${x + r * 1.08} ${t - r * 0.3} Q${x + r * 0.6} ${t - r * 0.55} ${x + r * 0.8} ${t + r * 0.1} Z`} fill="#c42a2a" />
          <rect x={x - r * 0.92} y={t - r * 0.05} width={r * 1.84} height={r * 0.3} rx={r * 0.15} fill="#f7f3ec" />
          <circle cx={x + r * 1.1} cy={t - r * 0.26} r={r * 0.2} fill="#f7f3ec" />
        </g>
      );
    case 'elf':
      return (
        <g transform={`rotate(-4 ${x} ${t})`}>
          <path d={`M${x - r * 0.8} ${t + r * 0.1} Q${x - r * 0.2} ${t - r * 1.0} ${x - r * 0.1} ${t - r * 1.7} Q${x + r * 0.4} ${t - r * 0.9} ${x + r * 0.8} ${t + r * 0.1} Z`} fill="#2f7a44" />
          <path d={`M${x - r * 0.45} ${t - r * 0.55} Q${x} ${t - r * 0.68} ${x + r * 0.5} ${t - r * 0.55}`} stroke="#c42f2a" strokeWidth={r * 0.13} fill="none" />
          <path d={`M${x - r * 0.88} ${t + r * 0.2} l${r * 0.22} ${-r * 0.24} l${r * 0.22} ${r * 0.24} l${r * 0.22} ${-r * 0.24} l${r * 0.22} ${r * 0.24} l${r * 0.22} ${-r * 0.24} l${r * 0.22} ${r * 0.24} l${r * 0.22} ${-r * 0.24} l${r * 0.2} ${r * 0.24}`} fill="#c42f2a" />
          <circle cx={x - r * 0.1} cy={t - r * 1.72} r={r * 0.12} fill="#f1c24b" />
        </g>
      );
    case 'earmuffs':
      return (
        <g>
          <path d={`M${x - r * 0.9} ${y - r * 0.1} Q${x} ${y - r * 1.55} ${x + r * 0.9} ${y - r * 0.1}`} stroke="#7d1a26" strokeWidth={r * 0.12} fill="none" />
          {[-1, 1].map((k) => (
            <g key={k}>
              <circle cx={x + k * r * 0.92} cy={y - r * 0.08} r={r * 0.27} fill="#f0e9f7" />
              <circle cx={x + k * r * 0.92} cy={y - r * 0.08} r={r * 0.17} fill="#e8b0c8" />
            </g>
          ))}
        </g>
      );
    case 'antlers':
      return (
        <g stroke="#7b4a2a" strokeWidth={r * 0.11} strokeLinecap="round" fill="none">
          <path d={`M${x - r * 0.9} ${y - r * 0.35} Q${x} ${y - r * 1.35} ${x + r * 0.9} ${y - r * 0.35}`} stroke="#c42f2a" strokeWidth={r * 0.1} />
          {[-1, 1].map((k) => (
            <path key={k} d={`M${x + k * r * 0.45} ${y - r * 0.95} q${k * r * 0.05} ${-r * 0.55} ${k * r * 0.4} ${-r * 0.85} M${x + k * r * 0.52} ${y - r * 1.3} l${k * r * 0.3} ${-r * 0.05} M${x + k * r * 0.62} ${y - r * 1.55} l${-k * r * 0.05} ${-r * 0.3}`} />
          ))}
        </g>
      );
    case 'bucket':
      return (
        <g transform={`rotate(12 ${x} ${t})`}>
          <path d={`M${x - r * 0.72} ${t + r * 0.12} L${x - r * 0.52} ${t - r * 0.85} H${x + r * 0.52} L${x + r * 0.72} ${t + r * 0.12} Z`} fill="#6f8db3" />
          <path d={`M${x - r * 0.2} ${t - r * 0.8} L${x - r * 0.28} ${t + r * 0.1}`} stroke="rgba(255,255,255,.45)" strokeWidth={r * 0.1} />
          <ellipse cx={x} cy={t - r * 0.85} rx={r * 0.52} ry={r * 0.1} fill="#f4f6ff" />
          <path d={`M${x - r * 0.68} ${t - r * 0.15} H${x + r * 0.68}`} stroke="#4d6a90" strokeWidth={r * 0.06} />
        </g>
      );
    default:
      return null;
  }
}
