import { useSyncExternalStore } from 'react';

// One small store for everything the user changes. Saved to localStorage (v1).
// Later phases add decorations / snowmen here under new keys without breaking old saves.

export type SnowLevel = 0 | 1 | 2 | 3; // off, light, medium, blizzard

export type SnowmanSpec = {
  id: string;
  x: number; y: number;        // ground contact point, scene units
  balls: number[];             // radii bottom → top
  hat: string; eyes: string; nose: string; mouth: string;
  buttons: string; arms: string; scarf: string;
};
export type Ornament = { id: string; type: string; fx: number; fy: number };
export type Garland = { id: string; a: [number, number]; b: [number, number]; color: string };

export type SceneState = {
  snow: SnowLevel;
  wind: number;            // -1..1
  sound: boolean;
  volume: number;          // 0..1
  treeLights: boolean;
  windowsOff: string[];    // ids of windows whose light the user switched off
  snowmen: SnowmanSpec[];
  ornaments: Ornament[];   // fx, fy are fractions of the tree sprite box
  topper: string;
  treeColor: string;       // warm | multi | blue | red
  treeTwinkle: boolean;
  garlands: Garland[];
  snowmanLimit: number;    // tractor clears snowmen above this count
};

const KEY = 'magical-village:v1';

export const DEFAULTS: SceneState = {
  snow: 2,
  wind: 0.2,
  sound: false,
  volume: 0.6,
  treeLights: true,
  windowsOff: [],
  snowmen: [],
  ornaments: [],
  snowmanLimit: 5,
  topper: 'star',
  treeColor: 'warm',
  treeTwinkle: true,
  garlands: [
    { id: 'g-1', a: [1090, 700], b: [2420, 760], color: 'warm' },
  ],
};

export const uid = () => Math.random().toString(36).slice(2, 9);

function read(): SceneState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULTS };
  }
}

let state: SceneState = read();
const subs = new Set<() => void>();

export function getState() {
  return state;
}

export function setState(patch: Partial<SceneState> | ((s: SceneState) => Partial<SceneState>)) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage can be unavailable (private mode, sandbox) — the scene still works */
  }
  subs.forEach((f) => f());
}

export function resetState() {
  setState({ ...DEFAULTS, sound: state.sound, volume: state.volume });
}

export function subscribe(f: () => void) {
  subs.add(f);
  return () => subs.delete(f);
}

export function useScene<T>(pick: (s: SceneState) => T): T {
  return useSyncExternalStore(subscribe, () => pick(state));
}
