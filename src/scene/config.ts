// All scene geometry lives in one coordinate space: the background plate (3520 × 1980).
// Every layer (DOM or canvas) is positioned in these units and scaled by <Stage>.

export const SCENE_W = 3520;
export const SCENE_H = 1980;

export type Rect = { x: number; y: number; w: number; h: number };

export type WindowSpot = Rect & {
  id: string;
  house: 'sweets' | 'left' | 'wand' | 'right';
  kind: 'shop' | 'house';
};

// Lit windows measured on the plate. Each one is its own interactive zone.
export const WINDOWS: WindowSpot[] = [
  // left side — Sugar Quill Sweets and neighbours
  { id: 'sweets-bay-l', house: 'sweets', kind: 'shop', x: 130, y: 990, w: 394, h: 550 },
  { id: 'sweets-bay-r', house: 'sweets', kind: 'shop', x: 730, y: 1080, w: 250, h: 390 },
  { id: 'sweets-attic', house: 'sweets', kind: 'house', x: 350, y: 270, w: 150, h: 340 },
  { id: 'left-gable', house: 'left', kind: 'house', x: 666, y: 224, w: 44, h: 116 },
  { id: 'left-tower', house: 'left', kind: 'house', x: 650, y: 464, w: 46, h: 136 },
  { id: 'left-dormer-1', house: 'left', kind: 'house', x: 820, y: 580, w: 84, h: 140 },
  { id: 'left-dormer-2', house: 'left', kind: 'house', x: 994, y: 420, w: 50, h: 116 },
  { id: 'left-dormer-3', house: 'left', kind: 'house', x: 1090, y: 730, w: 56, h: 170 },
  { id: 'left-turret', house: 'left', kind: 'house', x: 1254, y: 414, w: 36, h: 66 },
  { id: 'left-street-1', house: 'left', kind: 'house', x: 1200, y: 1184, w: 70, h: 152 },
  { id: 'left-street-2', house: 'left', kind: 'house', x: 1472, y: 950, w: 54, h: 130 },
  { id: 'left-street-3', house: 'left', kind: 'house', x: 1468, y: 1230, w: 46, h: 140 },
  { id: 'left-street-4', house: 'left', kind: 'house', x: 1570, y: 1240, w: 46, h: 96 },
  // right side — Willow & Wand and neighbours
  { id: 'wand-shop-l', house: 'wand', kind: 'shop', x: 2668, y: 1110, w: 200, h: 304 },
  { id: 'wand-shop-r', house: 'wand', kind: 'shop', x: 3014, y: 1044, w: 242, h: 400 },
  { id: 'wand-upper', house: 'wand', kind: 'house', x: 2668, y: 680, w: 74, h: 200 },
  { id: 'wand-gable', house: 'wand', kind: 'house', x: 2670, y: 376, w: 40, h: 114 },
  { id: 'right-big', house: 'right', kind: 'house', x: 3156, y: 360, w: 134, h: 300 },
  { id: 'right-stone', house: 'right', kind: 'house', x: 2364, y: 860, w: 60, h: 150 },
  { id: 'right-low-1', house: 'right', kind: 'house', x: 2340, y: 1210, w: 46, h: 134 },
  { id: 'right-low-2', house: 'right', kind: 'house', x: 2236, y: 1224, w: 64, h: 136 },
];

// Street lamps already painted on the plate: we add a living glow on top.
export const LAMPS = [
  { id: 'lamp-wand', x: 3194, y: 752, r: 170 },
  { id: 'lamp-mid', x: 2506, y: 978, r: 120 },
  { id: 'lamp-far', x: 2090, y: 1182, r: 70 },
];

// The tree is a separate sprite standing on the plaza.
export const TREE = { cx: 1760, baseY: 1705, h: 1080 };
export const TREE_IMG = { w: 1249, h: 1820 };

// Free street for the tractor and future snowmen (bottom band).
export const STREET = { y0: 1640, y1: 1980 };

// Walkable snow, traced on the plate (scene units). Snowmen, rolling balls and the
// ground snow layer live inside it.
export const GROUND: [number, number][] = [
  [0, 1980], [0, 1930], [80, 1905], [560, 1905], [640, 1768], [1100, 1765],
  [1170, 1610], [1500, 1565], [2000, 1545], [2400, 1565], [2640, 1625],
  [3300, 1650], [3520, 1700], [3520, 1980],
];
export const GROUND_TOP = 1500;

// The tractor's lane across the square.
export const LANE = { y: 1790, half: 64 };

export function inGround(x: number, y: number) {
  let inside = false;
  for (let i = 0, j = GROUND.length - 1; i < GROUND.length; j = i++) {
    const [xi, yi] = GROUND[i], [xj, yj] = GROUND[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Things further up the square are further away: a gentle perspective scale.
export const depthScale = (y: number) => 0.68 + 0.32 * Math.min(1, Math.max(0, (y - 1540) / 440));
