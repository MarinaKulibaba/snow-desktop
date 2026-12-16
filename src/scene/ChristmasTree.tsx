import { useMemo, useState } from 'react';
import { TREE } from './config';
import lights from './treeLights.json';
import { useScene } from '../state/store';
import { setUi, useUi } from '../state/ui';
import { OrnamentSvg, TopperSvg } from './tree/ornaments';
import { TREE_W as W, TREE_LEFT, TREE_TOP, loadTreeMask, startOrnamentDrag } from './tree/drag';

// The central tree: a separate cut-out sprite. Click it to open the decorator.
// Ornaments and the topper are stored in tree-relative fractions.

const BULB_COLORS: Record<string, string[]> = {
  warm: ['255,214,140'],
  multi: ['255,96,96', '255,214,102', '111,211,255', '140,255,158', '255,138,216'],
  blue: ['166,220,255', '232,246,255'],
  red: ['255,77,77', '255,200,87'],
};

export function ChristmasTree() {
  const on = useScene((s) => s.treeLights);
  const color = useScene((s) => s.treeColor);
  const twinkle = useScene((s) => s.treeTwinkle);
  const ornaments = useScene((s) => s.ornaments);
  const topper = useScene((s) => s.topper);
  const open = useUi((u) => u.panel === 'tree');
  const [loaded, setLoaded] = useState(false);

  const bulbs = useMemo(
    () =>
      (lights as [number, number, number][]).map(([fx, fy, a], i) => ({
        x: fx * W, y: fy * TREE.h,
        r: Math.max(9, Math.sqrt(a) * 2.2),
        d: ((i * 0.618) % 1) * 3.2,
        s: 1.6 + ((i * 0.37) % 1) * 2.4,
      })),
    [],
  );
  const cols = BULB_COLORS[color] ?? BULB_COLORS.warm;

  return (
    <div
      className={`tree${on ? '' : ' tree--dark'}${loaded ? ' tree--in' : ''}${twinkle ? '' : ' tree--still'}${open ? ' tree--open' : ''}`}
      style={{ left: TREE_LEFT, top: TREE_TOP, width: W, height: TREE.h, zIndex: TREE.baseY }}
    >
      <div className="tree__halo" aria-hidden />
      <img
        className="tree__img"
        src="./assets/tree.webp"
        alt=""
        width={W}
        height={TREE.h}
        draggable={false}
        onLoad={(e) => { setLoaded(true); loadTreeMask(e.currentTarget); }}
      />
      <div className="tree__bulbs" aria-hidden>
        {bulbs.map((b, i) => (
          <i
            key={i}
            style={{
              left: b.x - b.r, top: b.y - b.r, width: b.r * 2, height: b.r * 2,
              animationDuration: `${b.s}s`, animationDelay: `${-b.d}s`,
              ['--c' as string]: cols[i % cols.length],
            }}
          />
        ))}
      </div>
      {/* the click target follows the tree's triangle, not its bounding box */}
      <button
        type="button"
        className="tree__hit"
        aria-label="Прикрасити ялинку"
        onClick={() => setUi({ panel: open ? null : 'tree', mode: 'play' })}
      />
      <svg className="tree__decor" width={W} height={TREE.h} viewBox={`0 0 ${W} ${TREE.h}`}>
        {ornaments.map((o, i) => (
          <g
            key={o.id}
            transform={`translate(${o.fx * W} ${o.fy * TREE.h})`}
            className="orn"
            onPointerDown={open ? (e) => { e.preventDefault(); e.stopPropagation(); startOrnamentDrag(e.clientX, e.clientY, o.type, o.id); } : undefined}
          >
            <g className="orn__sway" style={{ animationDelay: `${-((i * 0.7) % 4)}s` }}>
              <OrnamentSvg type={o.type} />
            </g>
          </g>
        ))}
        <g transform={`translate(${W / 2} ${TREE.h * 0.035})`} className="topper">
          <circle r="120" fill="url(#topGlow)" className="topper__glow" />
          <TopperSvg type={topper} />
        </g>
        <defs>
          <radialGradient id="topGlow">
            <stop offset="0" stopColor="rgba(255,220,140,.6)" />
            <stop offset="1" stopColor="rgba(255,220,140,0)" />
          </radialGradient>
        </defs>
      </svg>
    </div>
  );
}
