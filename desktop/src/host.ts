// What the overlay knows about the real desktop, in overlay CSS pixels (= macOS points).
export type Rect = { id: string; x: number; y: number; w: number; h: number };
export type DesktopInfo = {
  windows: Rect[];   // front → back
  icons: Rect[];     // desktop icons (image box)
  floorY: number;    // bottom of the screen: snow lies there and around the Dock
  dock?: Rect;       // the Dock bar; snow also piles on top of it
};

export interface Host {
  onDesktop(cb: (d: DesktopInfo) => void): void;
  onCmd(cb: (c: string, arg?: unknown) => void): void;
  setInteractive(b: boolean): void;
  setMode(m: 'play' | 'normal'): void;
}

declare global {
  interface Window { snowAPI?: Host }
}
