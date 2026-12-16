import { useSyncExternalStore } from 'react';

// Transient UI state (not saved): which tool is active and which editor is open.
export type Ui = {
  mode: 'play' | 'garland' | 'sling';
  garlandColor: string;
  panel: null | 'tree' | { snowman: string };
};
let ui: Ui = { mode: 'play', garlandColor: 'multi', panel: null };
const subs = new Set<() => void>();
export const getUi = () => ui;
export function setUi(p: Partial<Ui>) {
  ui = { ...ui, ...p };
  subs.forEach((f) => f());
}
const sub = (f: () => void) => { subs.add(f); return () => subs.delete(f); };
export const useUi = <T,>(pick: (u: Ui) => T) => useSyncExternalStore(sub, () => pick(ui));
