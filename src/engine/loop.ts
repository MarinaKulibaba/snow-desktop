// One shared simulation clock for everything that moves in scene space
// (ground snow, tractor, effects). Pauses while the tab is hidden.

type Fn = (dt: number, t: number) => void;
const fns = new Set<Fn>();
let raf = 0, last = 0, running = false;

function frame(now: number) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  fns.forEach((f) => f(dt, now / 1000));
}
function start() {
  if (running || document.hidden) return;
  running = true;
  last = performance.now();
  raf = requestAnimationFrame(frame);
}
function stop() {
  running = false;
  cancelAnimationFrame(raf);
}
document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

export function onTick(f: Fn) {
  fns.add(f);
  start();
  return () => { fns.delete(f); };
}
