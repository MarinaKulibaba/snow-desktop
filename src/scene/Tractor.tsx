import { useEffect, useRef, useState } from 'react';
import { LANE, SCENE_W, depthScale } from './config';
import { onTick } from '../engine/loop';
import * as G from './ground/ground';
import { spray } from './fx';
import { engine, sfx } from '../audio/ambient';
import { getState } from '../state/store';

// A small snow tractor. It wakes up on its own when the street fills with snow,
// pushes the snow with its blade into drifts at the edges of the lane,
// turns around at the ends of the street and waits for snowmen in its way.
// Click it to stop; click again (or an arrow) to drive on.

export const tractor = {
  x: -500,
  y: LANE.y as number,      // the row it drives along (moves to snowmen when clearing them)
  clearing: false,
  dir: 1 as 1 | -1,
  moving: false,
  userStopped: false,
  pile: 0,
  wait: 0,
  idle: 6,
};
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((f) => f());

export function callTractor(dir?: 1 | -1) {
  tractor.userStopped = false;
  if (!tractor.moving && (tractor.x < -300 || tractor.x > SCENE_W + 300)) {
    if (!planClearing()) {
      tractor.dir = dir ?? (Math.random() < 0.5 ? 1 : -1);
      tractor.x = tractor.dir > 0 ? -320 : SCENE_W + 320;
    }
  } else if (dir) tractor.dir = dir;
  tractor.moving = true;
  emit();
}
export function stopTractor() {
  tractor.moving = false;
  tractor.userStopped = true;
  emit();
}

// obstacle check supplied by the snowmen layer
type Blocker = { id: string; x: number; y: number; r: number };
let blockers: () => Blocker[] = () => [];
let knock: (id: string, dir: number) => void = () => {};
export const setTractorBlockers = (f: () => Blocker[], k: typeof knock) => { blockers = f; knock = k; };

// when there are too many snowmen, drive along the row of the oldest one
function planClearing() {
  const list = blockers();
  if (list.length <= getState().snowmanLimit) { tractor.clearing = false; tractor.y = LANE.y; return false; }
  tractor.clearing = true;
  tractor.y = list[0].y;
  // enter from the side nearest to that snowman
  if (tractor.x < -300 || tractor.x > SCENE_W + 300) {
    tractor.dir = list[0].x < SCENE_W / 2 ? 1 : -1;
    tractor.x = tractor.dir > 0 ? -320 : SCENE_W + 320;
  }
  return true;
}

const LEN = 420; // tractor length in scene units at scale 1

export function Tractor() {
  const g = useRef<SVGGElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const wheels = useRef<SVGGElement[]>([]);
  const beam = useRef<SVGPathElement>(null);
  const [, force] = useState(0);
  const [chip, setChip] = useState(false);

  useEffect(() => {
    const on = () => force((n) => n + 1);
    listeners.add(on);
    let rot = 0, smoke = 0;
    const off = onTick((dt, t) => {
      const s = depthScale(tractor.y);
      const offscreen = tractor.x < -300 || tractor.x > SCENE_W + 300;
      // wake up when the lane is snowy, or when the square is crowded with snowmen
      if (!tractor.moving && !tractor.userStopped) {
        tractor.idle -= dt;
        if (tractor.idle <= 0) {
          tractor.idle = 4;
          if (offscreen && planClearing()) { tractor.moving = true; emit(); }
          else if (G.laneMean() > 0.62 || (getState().snow === 0 && G.laneMean() > 0.4)) { if (offscreen) tractor.y = LANE.y; callTractor(); }
        }
      }
      if (tractor.moving) {
        const front = tractor.x + tractor.dir * (LEN * 0.55) * s;
        // something in the way?
        const block = blockers().find(
          (b) => Math.abs(b.y - tractor.y) < LANE.half + b.r * 0.6 && (front - b.x) * tractor.dir > -b.r * 1.2 && (front - b.x) * tractor.dir < b.r + 40,
        );
        const crowded = blockers().length > getState().snowmanLimit;
        if (block && crowded) {
          // too many snowmen: push this one over and keep going
          knock(block.id, tractor.dir);
          tractor.pile += 12;
          sfx('crunch');
        } else if (block) {
          tractor.wait += dt;
          if (tractor.wait > 1.6) { tractor.dir = (tractor.dir * -1) as 1 | -1; tractor.wait = 0; dumpPile(front); }
        } else {
          tractor.wait = 0;
          const sp = (tractor.clearing ? 300 : 210) * s;
          tractor.x += tractor.dir * sp * dt;
          rot += (sp * dt * 360) / (2 * Math.PI * 34 * s) * tractor.dir;
          // the blade: take the lane snow, spill some to both edges
          const r = 64 * s;
          const got = G.take(front, tractor.y, r, 0.9);
          tractor.pile = Math.min(40, tractor.pile + got * 0.05);
          if (got > 0.4) {
            G.add(front - tractor.dir * 20, tractor.y - LANE.half - 22, 46, got * 0.012);
            G.add(front - tractor.dir * 20, tractor.y + LANE.half + 26, 46, got * 0.012);
            if (Math.random() < 0.6) spray(front + tractor.dir * 30, tractor.y - 10, 2 + Math.min(6, got * 0.15), { vx: tractor.dir * 220, up: 300, r: 6 });
          }
          tractor.pile *= 1 - dt * 0.05;
          // leaving the street: turn around once the whole lane is done
          if ((tractor.dir > 0 && tractor.x > SCENE_W + 340) || (tractor.dir < 0 && tractor.x < -340)) {
            tractor.pile = 0;
            if (planClearing()) tractor.dir = (tractor.dir * -1) as 1 | -1;
            else if (G.laneMean() > 0.32) tractor.dir = (tractor.dir * -1) as 1 | -1;
            else { tractor.moving = false; tractor.idle = 20; emit(); }
          }
        }
        smoke += dt;
        if (smoke > 0.35) { smoke = 0; spray(tractor.x - tractor.dir * 40 * s, tractor.y - 260 * s, 1, { vx: -tractor.dir * 30, up: 60, r: 7, spread: 6 }); }
      }
      engine(tractor.moving, 0.6);
      // write the transform directly: no React render per frame
      if (g.current) {
        const bob = tractor.moving ? Math.sin(t * 18) * 1.2 : 0;
        g.current.setAttribute('transform', `translate(${tractor.x} ${tractor.y + 6 + bob}) scale(${tractor.dir * s} ${s})`);
        if (svg.current) svg.current.style.zIndex = String(Math.round(tractor.y + 2));
      }
      wheels.current.forEach((w) => {
        const cx = w.dataset.cx, cy = w.dataset.cy;
        w.setAttribute('transform', `rotate(${rot} ${cx} ${cy})`);
      });
      if (beam.current) beam.current.style.opacity = String(0.55 + Math.sin(t * 9) * 0.05);
    });
    return () => { off(); listeners.delete(on); engine(false, 0); };
  }, []);

  const s = depthScale(tractor.y);
  const hidden = tractor.x < -400 || tractor.x > SCENE_W + 400;

  return (
    <>
      <svg ref={svg} className="layer-svg" width={SCENE_W} height={1980} viewBox={`0 0 ${SCENE_W} 1980`} style={{ zIndex: LANE.y }} aria-hidden={hidden}>
        <defs>
          <linearGradient id="tr-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d4423a" /><stop offset="1" stopColor="#8f1f25" />
          </linearGradient>
          <linearGradient id="tr-blade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#c78a1e" /><stop offset="0.6" stopColor="#f2bd45" /><stop offset="1" stopColor="#a86c12" />
          </linearGradient>
          <linearGradient id="tr-beam" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="rgba(255,236,180,.55)" /><stop offset="1" stopColor="rgba(255,236,180,0)" />
          </linearGradient>
          <radialGradient id="tr-glass"><stop offset="0" stopColor="#ffe3a3" /><stop offset="1" stopColor="#d98b3a" /></radialGradient>
        </defs>
        <g ref={g}>
          {/* clickable body */}
          <g
            className="tractor__body"
            onClick={(e) => {
              e.stopPropagation();
              if (tractor.moving) { stopTractor(); setChip(true); }
              else { setChip(false); callTractor(tractor.dir); }
            }}
          >
            <ellipse cx="10" cy="4" rx="230" ry="22" fill="rgba(20,24,60,.35)" />
            <path ref={beam} d="M178 -118 L560 -190 L560 -30 Z" fill="url(#tr-beam)" />
            {/* rear wheel */}
            <g ref={(el) => { if (el) wheels.current[0] = el; }} data-cx="-92" data-cy="-62">
              <circle cx="-92" cy="-62" r="62" fill="#1d1a26" />
              <circle cx="-92" cy="-62" r="52" fill="none" stroke="#2d2938" strokeWidth="10" strokeDasharray="12 9" />
              <circle cx="-92" cy="-62" r="30" fill="#e3a836" />
              <path d="M-92 -92 V-32 M-122 -62 H-62" stroke="#9c6a16" strokeWidth="7" />
            </g>
            {/* chassis + engine hood */}
            <path d="M-150 -130 H60 Q70 -130 72 -120 L84 -60 H-150 Z" fill="url(#tr-body)" />
            <path d="M40 -150 H150 Q172 -150 176 -128 L184 -78 H40 Z" fill="url(#tr-body)" />
            <path d="M48 -142 H150" stroke="rgba(255,255,255,.35)" strokeWidth="5" strokeLinecap="round" />
            <path d="M120 -136 v48 M136 -136 v48 M152 -136 v48" stroke="#6d151b" strokeWidth="5" strokeLinecap="round" />
            {/* exhaust */}
            <rect x="70" y="-215" width="14" height="70" rx="5" fill="#2a2632" />
            {/* cabin with a warm lamp inside */}
            <path d="M-150 -130 V-262 Q-150 -272 -140 -272 H20 Q34 -272 36 -260 L52 -130 Z" fill="#7c1c22" />
            <path d="M-130 -146 V-248 H8 L24 -146 Z" fill="url(#tr-glass)" opacity=".92" />
            <path d="M-56 -248 V-146" stroke="#7c1c22" strokeWidth="9" />
            <path d="M-160 -280 Q-150 -296 -60 -296 Q30 -296 46 -280 L40 -268 H-156 Z" fill="#f3f6ff" />
            <circle cx="-14" cy="-282" r="9" fill="#ffb54a" className="tractor__beacon" />
            {/* headlight */}
            <circle cx="176" cy="-112" r="13" fill="#fff6d0" />
            {/* front wheel */}
            <g ref={(el) => { if (el) wheels.current[1] = el; }} data-cx="118" data-cy="-38">
              <circle cx="118" cy="-38" r="38" fill="#1d1a26" />
              <circle cx="118" cy="-38" r="31" fill="none" stroke="#2d2938" strokeWidth="7" strokeDasharray="9 7" />
              <circle cx="118" cy="-38" r="18" fill="#e3a836" />
            </g>
            {/* plow arm and blade */}
            <path d="M150 -70 L214 -52" stroke="#2a2632" strokeWidth="14" strokeLinecap="round" />
            <path d="M206 -118 Q246 -96 252 -4 L214 0 Q216 -62 192 -98 Z" fill="url(#tr-blade)" />
            <path d="M214 0 H254" stroke="#7a4d0e" strokeWidth="6" />
            {/* snow piled on the blade */}
            <path d={`M250 -8 q${20 + tractor.pile} -${10 + tractor.pile * 1.4} ${40 + tractor.pile * 1.6} 0 Z`} fill="#f2f5ff" />
            <path d="M-150 -60 H84" stroke="#3a1015" strokeWidth="6" />
          </g>
        </g>
      </svg>
      {chip && !tractor.moving && (
        <div
          className="chip"
          style={{ left: tractor.x - 150, top: tractor.y - 420 * s, zIndex: 2001 }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button type="button" onClick={() => { callTractor(-1); setChip(false); }} aria-label="Їхати ліворуч">
            <svg viewBox="0 0 24 24" width="26" height="26"><path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <span>Трактор</span>
          <button type="button" onClick={() => { callTractor(1); setChip(false); }} aria-label="Їхати праворуч">
            <svg viewBox="0 0 24 24" width="26" height="26"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      )}
    </>
  );
}

function dumpPile(front: number) {
  if (tractor.pile > 2) G.add(front, tractor.y, 70, Math.min(1.4, tractor.pile * 0.05));
  tractor.pile = 0;
}
