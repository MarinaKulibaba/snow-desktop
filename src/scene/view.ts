import type { View } from './Stage';

// The current scene→screen mapping, readable outside React (canvas loops, pointer math).
let view: View = { scale: 1, ox: 0, oy: 0, vw: 1, vh: 1 };

export const getView = () => view;
export const setViewRef = (v: View) => { view = v; };

export function toScene(clientX: number, clientY: number) {
  return { x: (clientX - view.ox) / view.scale, y: (clientY - view.oy) / view.scale };
}
export function toScreen(x: number, y: number) {
  return { x: view.ox + x * view.scale, y: view.oy + y * view.scale };
}
