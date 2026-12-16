import { memo } from 'react';
import { WINDOWS, type WindowSpot } from './config';
import { setState, useScene } from '../state/store';
import { sfx } from '../audio/ambient';

// Every lit window is its own interactive zone.
// Phase 1: hover highlight + switching the room light on/off (saved).
// Phase 2 will open shutters, show interiors and a sill for decorations — same ids, same zones.

const WindowZone = memo(function WindowZone({ w, off, i }: { w: WindowSpot; off: boolean; i: number }) {
  const toggle = () => {
    setState((s) => ({
      windowsOff: off ? s.windowsOff.filter((id) => id !== w.id) : [...s.windowsOff, w.id],
    }));
    sfx('click');
  };
  return (
    <button
      type="button"
      className={`win win--${w.kind}${off ? ' win--off' : ''}`}
      style={{
        left: w.x,
        top: w.y,
        width: w.w,
        height: w.h,
        animationDelay: `${-(i * 1.37) % 6}s`,
      }}
      aria-label={off ? 'Увімкнути світло у вікні' : 'Вимкнути світло у вікні'}
      aria-pressed={!off}
      onClick={toggle}
    >
      <span className="win__glow" />
      <span className="win__dark" />
    </button>
  );
});

export function Windows() {
  const off = useScene((s) => s.windowsOff);
  return (
    <div className="windows">
      {WINDOWS.map((w, i) => (
        <WindowZone key={w.id} w={w} i={i} off={off.includes(w.id)} />
      ))}
    </div>
  );
}
