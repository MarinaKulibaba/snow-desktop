import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { SCENE_H, SCENE_W } from './config';
import { setViewRef } from './view';

// Maps scene units (3520×1980) to the screen like `object-fit: cover`.
// The focus point keeps the tree and the square in view on narrow screens.
// <Stage> owns the viewport; each <World> is one transformed layer in scene units,
// so screen-space canvases (snow) can be slotted between world layers.

export type View = { scale: number; ox: number; oy: number; vw: number; vh: number };

const FOCUS_X = 0.5;
const FOCUS_Y = 0.62;

function compute(): View {
  const v = computeRaw();
  setViewRef(v);
  return v;
}

function computeRaw(): View {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const scale = Math.max(vw / SCENE_W, vh / SCENE_H);
  const ox = Math.min(0, Math.max(vw - SCENE_W * scale, vw / 2 - SCENE_W * FOCUS_X * scale));
  const oy = Math.min(0, Math.max(vh - SCENE_H * scale, vh / 2 - SCENE_H * FOCUS_Y * scale));
  return { scale, ox, oy, vw, vh };
}

const ViewCtx = createContext<View>(compute());
export const useView = () => useContext(ViewCtx);

export function Stage({ children }: { children: ReactNode }) {
  const [view, setView] = useState(compute);

  useEffect(() => {
    let raf = 0;
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setView(compute()));
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onResize);
    };
  }, []);

  return (
    <ViewCtx.Provider value={view}>
      <div className="viewport">{children}</div>
    </ViewCtx.Provider>
  );
}

export function World({ children, name }: { children: ReactNode; name: string }) {
  const v = useView();
  return (
    <div
      className={`world world--${name}`}
      style={{
        width: SCENE_W,
        height: SCENE_H,
        transform: `translate(${v.ox}px, ${v.oy}px) scale(${v.scale})`,
      }}
    >
      {children}
    </div>
  );
}
