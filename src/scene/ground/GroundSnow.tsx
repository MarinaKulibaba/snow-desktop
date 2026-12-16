import { useEffect, useRef } from 'react';
import { GROUND_TOP, SCENE_H, SCENE_W } from '../config';
import { onTick } from '../../engine/loop';
import { isLite } from '../../state/perf';
import * as G from './ground';

// Canvas in scene space (half resolution) that shows snow lying on the square.
export function GroundSnow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    G.init();
    const cv = ref.current!;
    const s = 0.5;
    cv.width = Math.round(SCENE_W * s);
    cv.height = Math.round((SCENE_H - GROUND_TOP) * s);
    const ctx = cv.getContext('2d')!;
    let since = 0, saveT = 0;
    const off = onTick((dt) => {
      G.step(dt);
      since += dt; saveT += dt;
      const every = isLite() ? 1 / 6 : 1 / 15;
      if (since >= every && G.takeDirty()) { since = 0; G.draw(ctx, cv.width, cv.height, s); }
      if (saveT > 8) { saveT = 0; G.save(); }
    });
    const bye = () => G.save();
    window.addEventListener('pagehide', bye);
    return () => { off(); window.removeEventListener('pagehide', bye); };
  }, []);
  return (
    <canvas
      ref={ref}
      className="ground"
      style={{ left: 0, top: GROUND_TOP, width: SCENE_W, height: SCENE_H - GROUND_TOP }}
      aria-hidden
    />
  );
}
