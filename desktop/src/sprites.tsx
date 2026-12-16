import { renderToStaticMarkup } from 'react-dom/server';
import { SnowmanSvg, stack } from '../../src/scene/snowmen/parts';

// SVG artwork turned into cached bitmaps for the canvas.

export type Look = { hat: string; eyes: string; nose: string; mouth: string; buttons: string; arms: string; scarf: string };

export function manBox(balls: number[]) {
  const P = stack(balls);
  const t = P[P.length - 1];
  const R = balls[0];
  const w = R * 6;
  const h = -(t.y - t.r * 3.0) + R * 0.5;
  return { w, h, ax: w / 2, ay: h - R * 0.5 };
}

type Sprite = { img: HTMLImageElement; w: number; h: number; ax: number; ay: number; ready: boolean };
const cache = new Map<string, Sprite>();

export function manSprite(balls: number[], look: Look): Sprite {
  const key = balls.map((b) => b.toFixed(1)).join(',') + JSON.stringify(look);
  let s = cache.get(key);
  if (s) return s;
  const b = manBox(balls);
  const markup = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width={b.w * 2} height={b.h * 2} viewBox={`${-b.w / 2} ${-b.ay} ${b.w} ${b.h}`}>
      <SnowmanSvg s={{ balls, ...look }} />
    </svg>,
  );
  const img = new Image();
  s = { img, ...b, ready: false };
  const ref = s;
  img.onload = () => { ref.ready = true; };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
  if (cache.size > 120) cache.delete(cache.keys().next().value as string);
  cache.set(key, s);
  return s;
}

// The little red snow tractor (body only; wheels are drawn live so they can turn).
const TRACTOR = `
<svg xmlns="http://www.w3.org/2000/svg" width="880" height="640" viewBox="-170 -310 440 320">
<defs>
<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d4423a"/><stop offset="1" stop-color="#8f1f25"/></linearGradient>
<linearGradient id="k" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c78a1e"/><stop offset=".6" stop-color="#f2bd45"/><stop offset="1" stop-color="#a86c12"/></linearGradient>
<radialGradient id="g"><stop offset="0" stop-color="#ffe3a3"/><stop offset="1" stop-color="#d98b3a"/></radialGradient>
</defs>
<path d="M-150 -130 H60 Q70 -130 72 -120 L84 -60 H-150 Z" fill="url(#b)"/>
<path d="M40 -150 H150 Q172 -150 176 -128 L184 -78 H40 Z" fill="url(#b)"/>
<path d="M48 -142 H150" stroke="rgba(255,255,255,.35)" stroke-width="5" stroke-linecap="round"/>
<path d="M120 -136 v48 M136 -136 v48 M152 -136 v48" stroke="#6d151b" stroke-width="5" stroke-linecap="round"/>
<rect x="70" y="-215" width="14" height="70" rx="5" fill="#2a2632"/>
<path d="M-150 -130 V-262 Q-150 -272 -140 -272 H20 Q34 -272 36 -260 L52 -130 Z" fill="#7c1c22"/>
<path d="M-130 -146 V-248 H8 L24 -146 Z" fill="url(#g)" opacity=".92"/>
<path d="M-56 -248 V-146" stroke="#7c1c22" stroke-width="9"/>
<path d="M-160 -280 Q-150 -296 -60 -296 Q30 -296 46 -280 L40 -268 H-156 Z" fill="#f3f6ff"/>
<circle cx="-14" cy="-282" r="9" fill="#ffb54a"/>
<circle cx="176" cy="-112" r="13" fill="#fff6d0"/>
<path d="M150 -70 L214 -52" stroke="#2a2632" stroke-width="14" stroke-linecap="round"/>
<path d="M206 -118 Q246 -96 252 -4 L214 0 Q216 -62 192 -98 Z" fill="url(#k)"/>
<path d="M214 0 H254" stroke="#7a4d0e" stroke-width="6"/>
<path d="M-150 -60 H84" stroke="#3a1015" stroke-width="6"/>
</svg>`;
export const tractorImg = new Image();
tractorImg.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(TRACTOR);
// image maps local units (-170..270, -310..10) at 2 px per unit
export const TRACTOR_BOX = { x0: -170, y0: -310, w: 440, h: 320 };
