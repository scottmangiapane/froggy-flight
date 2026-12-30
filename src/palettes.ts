export interface Palette {
  wall: string;
  /** Background shapes; close to the wall colour so they read as harmless. */
  decor: string;
  decor2: string;
  floor: string;
  /** Anything you can crash into. */
  solid: string;
  accent: string;
  bright: string;
  cat: string;
}

/** All bright, so a dark-looking room always means the lights are off. */
const PALETTES: Palette[] = [
  { wall: '#ffd8b5', decor: '#ffc795', decor2: '#ffe6cd', floor: '#e76f51', solid: '#264653', accent: '#2a9d8f', bright: '#e63946', cat: '#22233b' },
  { wall: '#8fd9d1', decor: '#77cbc3', decor2: '#aee6df', floor: '#1f7a8c', solid: '#5a2a5e', accent: '#ff6b6b', bright: '#fff07c', cat: '#22233b' },
  { wall: '#ffb3c1', decor: '#ff9fb1', decor2: '#ffcbd5', floor: '#a4133c', solid: '#3c1642', accent: '#ff7b00', bright: '#1d7874', cat: '#22233b' },
  { wall: '#ffe066', decor: '#ffd43b', decor2: '#ffec99', floor: '#f08c00', solid: '#364fc7', accent: '#e64980', bright: '#e03131', cat: '#22233b' },
  { wall: '#b8c0ff', decor: '#a3adfb', decor2: '#ced4ff', floor: '#5f3dc4', solid: '#2b1a5a', accent: '#f783ac', bright: '#ffec99', cat: '#22233b' },
  { wall: '#a9d8f5', decor: '#93c9ec', decor2: '#cbe8fa', floor: '#1d5fa8', solid: '#6a1b3d', accent: '#ff8c42', bright: '#e63946', cat: '#22233b' },
];

/** Blends two #rrggbb colours. */
export function blend(a: string, b: string, t: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  const parts = [1, 3, 5].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t));
  return `#${parts.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

const NIGHT = '#1c2452';

/** Cords and lamp stems when the lights are off: thin, and otherwise near-black, they were easy to forget. */
export const CORD_IN_DARK = '#6b76b3';
/** A colour by moonlight: dimmer and bluer, but still easy to see coming. */
export const moonlit = (color: string, dark: boolean, dim = 0.24): string => (dark ? blend(color, NIGHT, dim) : color);

/** Lights off: near-black silhouettes, with only the bugs still bright. */
const DARK_PALETTES: Palette[] = PALETTES.map((p) => ({
  wall: blend(p.wall, NIGHT, 0.88),
  decor: blend(p.decor, '#141a40', 0.9),
  decor2: blend(p.decor2, NIGHT, 0.8),
  floor: blend(p.floor, '#080a1c', 0.82),
  solid: '#070918',
  accent: blend(p.accent, '#0d1130', 0.76),
  bright: blend(p.bright, '#ffffff', 0.35),
  cat: '#070918',
}));

export const PALETTE_COUNT = PALETTES.length;

/** A stormy night, but light enough to see by. */
const OUTSIDE: Palette = {
  wall: '#4a5a94', decor: '#3e4c82', decor2: '#5d6fac', floor: '#23594a', solid: '#12152f', accent: '#ffb347', bright: '#ff6b6b', cat: '#0b0d20',
};
/** Not one of the colours a room can have. */
export const OUTSIDE_PALETTE = PALETTES.length;

export function paletteFor(index: number, dark = false): Palette {
  if (index === OUTSIDE_PALETTE) return OUTSIDE;
  return (dark ? DARK_PALETTES : PALETTES)[index % PALETTES.length]!;
}
