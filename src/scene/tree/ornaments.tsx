import { useId } from 'react';

// Tree ornaments in local units (hanging point at 0,0, body below it). Sizes are in scene units.

export const ORNAMENTS: { id: string; label: string }[] = [
  { id: 'ball-red', label: 'Червона' },
  { id: 'ball-blue', label: 'Синя' },
  { id: 'ball-silver', label: 'Срібна' },
  { id: 'ball-purple', label: 'Фіолетова' },
  { id: 'ball-green', label: 'Зелена' },
  { id: 'gold', label: 'Золота' },
  { id: 'gold-matte', label: 'Матова' },
  { id: 'bow', label: 'Бант' },
  { id: 'cane', label: 'Льодяник' },
  { id: 'flake', label: 'Сніжинка' },
  { id: 'star', label: 'Зірочка' },
  { id: 'bell', label: 'Дзвіночок' },
  { id: 'gift-red', label: 'Подарунок' },
  { id: 'gift-green', label: 'Подарунок' },
];

export const TOPPERS = [
  { id: 'star', label: 'Золота зірка' },
  { id: 'silver', label: 'Срібна зірка' },
  { id: 'flake', label: 'Сніжинка' },
  { id: 'none', label: 'Без' },
];

const BALL: Record<string, [string, string, string]> = {
  'ball-red': ['#ff6b6b', '#c4202a', '#6e0c14'],
  'ball-blue': ['#7fb1ff', '#2b56b8', '#0f2760'],
  'ball-silver': ['#ffffff', '#b9c3d6', '#5d6880'],
  'ball-purple': ['#c99bff', '#6b35b5', '#2f1460'],
  'ball-green': ['#8be0a0', '#2c8a4c', '#0e3d20'],
  gold: ['#fff1b0', '#e0a93a', '#7a4d0c'],
  'gold-matte': ['#f3d58e', '#c79a45', '#80602a'],
};

export function OrnamentSvg({ type }: { type: string }) {
  const u = useId().replace(/:/g, '');
  if (BALL[type]) {
    const [a, b, c] = BALL[type];
    const matte = type === 'gold-matte';
    return (
      <g>
        <defs>
          <radialGradient id={u} cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor={a} /><stop offset="0.55" stopColor={b} /><stop offset="1" stopColor={c} />
          </radialGradient>
        </defs>
        <path d="M0 -14 V2" stroke="#c9b27a" strokeWidth="1.5" />
        <rect x="-5" y="0" width="10" height="7" rx="1.5" fill="#d9b55a" />
        <circle cx="0" cy="27" r="21" fill={`url(#${u})`} />
        {!matte && <ellipse cx="-7" cy="19" rx="6" ry="4" fill="rgba(255,255,255,.8)" transform="rotate(-30 -7 19)" />}
        {type === 'ball-red' && <path d="M-20 27 Q0 34 20 27" stroke="#ffd27a" strokeWidth="2.5" fill="none" />}
        {type === 'ball-blue' && <path d="M-6 25 l6-6 6 6-6 6Z" fill="#cfe3ff" />}
      </g>
    );
  }
  switch (type) {
    case 'bow':
      return (
        <g fill="#c0202c">
          <path d="M0 8 C-8 -6 -28 -4 -24 8 C-22 16 -8 12 0 8 Z M0 8 C8 -6 28 -4 24 8 C22 16 8 12 0 8 Z" />
          <path d="M-2 10 L-12 38 L-5 34 L-2 40 Z M2 10 L12 38 L5 34 L2 40 Z" />
          <circle cx="0" cy="9" r="5" fill="#8a1220" />
        </g>
      );
    case 'cane':
      return (
        <g strokeLinecap="round" fill="none">
          <path d="M8 48 V12 a10 10 0 0 0 -20 0" stroke="#fbf6f0" strokeWidth="8" />
          <path d="M8 48 V12 a10 10 0 0 0 -20 0" stroke="#d1262f" strokeWidth="8" strokeDasharray="5 6" />
        </g>
      );
    case 'flake':
      return (
        <g stroke="#eef6ff" strokeWidth="3" strokeLinecap="round" transform="translate(0 24)">
          {[0, 60, 120].map((a) => (
            <g key={a} transform={`rotate(${a})`}>
              <path d="M0 -20 V20 M0 -12 l-6 -6 M0 -12 l6 -6 M0 12 l-6 6 M0 12 l6 6" />
            </g>
          ))}
          <circle r="3.5" fill="#bfe1ff" stroke="none" />
        </g>
      );
    case 'star':
      return (
        <g transform="translate(0 24)">
          <path d="M0 -20 L5.9 -8 L19 -6.2 L9.5 3 L11.8 16 L0 10 L-11.8 16 L-9.5 3 L-19 -6.2 L-5.9 -8 Z" fill="#f6c946" stroke="#b07a12" strokeWidth="1.5" />
          <path d="M0 -12 L3 -5 L-3 -5 Z" fill="rgba(255,255,255,.6)" />
        </g>
      );
    case 'bell':
      return (
        <g>
          <path d="M0 -10 V4" stroke="#c9b27a" strokeWidth="1.5" />
          <path d="M-18 38 Q-18 8 0 6 Q18 8 18 38 Z" fill="#e2b04a" />
          <path d="M-12 30 Q-10 14 -2 11" stroke="rgba(255,255,255,.6)" strokeWidth="3" fill="none" />
          <rect x="-21" y="36" width="42" height="6" rx="3" fill="#b8862a" />
          <circle cx="0" cy="44" r="4.5" fill="#8a5d12" />
          <path d="M-6 6 q6 -8 12 0" fill="#c0202c" />
        </g>
      );
    case 'gift-red':
    case 'gift-green': {
      const [box, rib] = type === 'gift-red' ? ['#c4202a', '#f2cf63'] : ['#2b7a46', '#f2e6d0'];
      return (
        <g>
          <rect x="-17" y="12" width="34" height="30" rx="3" fill={box} />
          <rect x="-19" y="6" width="38" height="10" rx="2" fill={box} />
          <rect x="-3.5" y="6" width="7" height="36" fill={rib} />
          <path d="M0 6 C-6 -4 -16 0 -10 6 Z M0 6 C6 -4 16 0 10 6 Z" fill={rib} />
        </g>
      );
    }
    default:
      return null;
  }
}

export function TopperSvg({ type }: { type: string }) {
  if (type === 'none') return null;
  if (type === 'flake')
    return (
      <g stroke="#e9f6ff" strokeWidth="7" strokeLinecap="round">
        {[0, 60, 120].map((a) => (
          <g key={a} transform={`rotate(${a})`}>
            <path d="M0 -58 V58 M0 -36 l-16 -16 M0 -36 l16 -16 M0 36 l-16 16 M0 36 l16 16" />
          </g>
        ))}
        <circle r="10" fill="#bfe1ff" stroke="none" />
      </g>
    );
  const [f, s] = type === 'silver' ? ['#eef2fa', '#8e9bb5'] : ['#ffd257', '#b27a10'];
  return (
    <g>
      <path d="M0 -62 L17 -21 L60 -19 L27 9 L37 52 L0 29 L-37 52 L-27 9 L-60 -19 L-17 -21 Z" fill={f} stroke={s} strokeWidth="4" strokeLinejoin="round" />
      <path d="M0 -40 L9 -16 L-9 -16 Z" fill="rgba(255,255,255,.7)" />
    </g>
  );
}
