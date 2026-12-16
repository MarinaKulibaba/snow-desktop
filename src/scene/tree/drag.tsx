import { useEffect, useState } from 'react';
import { TREE, TREE_IMG } from '../config';
import { getState, setState, uid } from '../../state/store';
import { toScene, getView } from '../view';
import { OrnamentSvg } from './ornaments';
import { spray } from '../fx';
import { sfx } from '../../audio/ambient';

// Drag & drop of ornaments: from the decorator panel onto the tree, or from one branch to another.
// Positions are saved as fractions of the tree sprite, so they stay put at any screen size.

export const TREE_W = (TREE.h * TREE_IMG.w) / TREE_IMG.h;
export const TREE_LEFT = TREE.cx - TREE_W / 2;
export const TREE_TOP = TREE.baseY - TREE.h;

// alpha mask of the tree sprite: ornaments only stick to branches
let mask: { w: number; h: number; a: Uint8ClampedArray } | null = null;
export function loadTreeMask(img: HTMLImageElement) {
  const w = 200, h = Math.round((200 * TREE_IMG.h) / TREE_IMG.w);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  const a = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3];
  mask = { w, h, a };
}
export function onBranch(fx: number, fy: number) {
  if (fx < 0 || fx > 1 || fy < 0.04 || fy > 0.86) return false;
  if (!mask) return true;
  const x = Math.round(fx * (mask.w - 1)), y = Math.round(fy * (mask.h - 1));
  // the hook point and a bit below must be on needles
  return mask.a[y * mask.w + x] > 140 && mask.a[Math.min(mask.h - 1, y + 3) * mask.w + x] > 100;
}

export function sceneToTree(x: number, y: number) {
  return { fx: (x - TREE_LEFT) / TREE_W, fy: (y - TREE_TOP) / TREE.h };
}

type Drag = { type: string; id?: string; x: number; y: number };
let drag: Drag | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function startOrnamentDrag(cx: number, cy: number, type: string, id?: string) {
  drag = { type, id, x: cx, y: cy };
  if (id) setState((s) => ({ ornaments: s.ornaments.filter((o) => o.id !== id) }));
  emit();
  const move = (ev: PointerEvent) => { if (drag) { drag.x = ev.clientX; drag.y = ev.clientY; emit(); } };
  const up = (ev: PointerEvent) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    const d = drag;
    drag = null;
    emit();
    if (!d) return;
    // the visual centre of an ornament sits ~24 units below its hook
    const p = toScene(ev.clientX, ev.clientY - 24 * getView().scale);
    const t = sceneToTree(p.x, p.y);
    if (onBranch(t.fx, t.fy)) {
      if (getState().ornaments.length >= 90) return;
      setState((s) => ({ ornaments: [...s.ornaments, { id: d.id ?? uid(), type: d.type, fx: t.fx, fy: t.fy }] }));
      sfx('pop');
    } else if (d.id) {
      spray(p.x, p.y + 24, 10, { r: 4, up: 120 });
      sfx('off');
    }
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

// tap-to-hang for keyboards and touch: a free spot on a branch
export function hangSomewhere(type: string) {
  const list = getState().ornaments;
  for (let k = 0; k < 400; k++) {
    const fy = 0.12 + Math.random() * 0.72;
    const spread = 0.08 + fy * 0.42;
    const fx = 0.5 + (Math.random() * 2 - 1) * spread;
    if (!onBranch(fx, fy)) continue;
    if (list.some((o) => Math.hypot((o.fx - fx) * TREE_W, (o.fy - fy) * TREE.h) < 60)) continue;
    setState({ ornaments: [...list, { id: uid(), type, fx, fy }] });
    sfx('pop');
    return;
  }
}

export function DragGhost() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    subs.add(f);
    return () => { subs.delete(f); };
  }, []);
  if (!drag) return null;
  const s = getView().scale;
  const t = sceneToTree(...(Object.values(toScene(drag.x, drag.y - 24 * s)) as [number, number]));
  const ok = onBranch(t.fx, t.fy);
  return (
    <svg
      className={'ghost' + (ok ? ' ghost--ok' : '')}
      style={{ left: drag.x - 60 * s, top: drag.y - 60 * s - 24 * s, width: 120 * s, height: 120 * s }}
      viewBox="-60 -36 120 120"
      aria-hidden
    >
      <OrnamentSvg type={drag.type} />
    </svg>
  );
}
