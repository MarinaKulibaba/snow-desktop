// Adaptive quality: on slow machines the scene quietly switches to a lighter mode
// (fewer flakes, 1× canvas resolution, static bulbs and fog) instead of stuttering.

let lite = false;
const subs = new Set<() => void>();

export const isLite = () => lite;
export const onLiteChange = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

function setLite(v: boolean) {
  if (v === lite) return;
  lite = v;
  document.documentElement.classList.toggle('lite', v);
  subs.forEach((f) => f());
}

// Sample the real frame rate for a few seconds after the scene settles.
export function watchPerformance() {
  let frames = 0;
  let t0 = 0;
  let raf = 0;
  const tick = (now: number) => {
    if (document.hidden) { t0 = 0; frames = 0; raf = requestAnimationFrame(tick); return; }
    if (!t0) t0 = now;
    frames++;
    const dt = now - t0;
    if (dt > 3000) {
      const fps = (frames * 1000) / dt;
      if (fps < 42) setLite(true);
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  const start = window.setTimeout(() => (raf = requestAnimationFrame(tick)), 2500);
  return () => { window.clearTimeout(start); cancelAnimationFrame(raf); };
}
