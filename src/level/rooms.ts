import { PALETTE_COUNT } from '../draw/palettes.ts';
import { mix, shuffle } from '../maths.ts';
import { indoorDifficulty, type Theme } from '../world/space.ts';
import type { Room, World } from '../world/world.ts';
import type { ObstacleName } from './patterns.ts';

/** Which kind of room comes next. */

/** Each batch of rooms holds all of these, so speciality rooms come up half as often. Garages come at the end of a house instead. */
export const THEMES: readonly Theme[] = [
  'living', 'living', 'bedroom', 'bedroom', 'workshop', 'office', 'kitchen', 'gym', 'bathroom', 'library',
  'playroom', 'music', 'laundry', 'greenhouse', 'attic',
];

/** Rooms that often start with something to watch. Left to chance, it's hardly ever picked, as it doesn't block the way. */
const SCREENS: Partial<Record<Theme, { name: ObstacleName; chance: number }>> = {
  living: { name: 'tv', chance: 0.4 }, bedroom: { name: 'tv', chance: 0.15 }, office: { name: 'desk', chance: 0.5 },
};

/** The next room's theme, never the same one twice running. */
function nextTheme(w: World, previous: Theme): Theme {
  if (w.upcoming.every((t) => t === previous)) w.upcoming.push(...shuffle(THEMES, w.rng));
  const i = w.upcoming.findIndex((t) => t !== previous);
  return w.upcoming.splice(i, 1)[0]!;
}

/** Starts the next room, which goes well with the last one. */
export function addRoom(w: World, x: number, last: Room): void {
  // One house in every three ends with its garage.
  if (w.garages.length === 0) w.garages = shuffle([true, false, false], w.rng);
  const theme = w.roomsLeft === 0 && w.garages.pop() ? 'garage' : nextTheme(w, last.theme);
  if (theme === 'garage') w.mustHave = 'car';
  const screen = SCREENS[theme];
  if (screen && w.rng() < screen.chance) w.mustHave = screen.name;
  // Any colours but the last room's.
  const palette = (last.palette + 1 + Math.floor(w.rng() * (PALETTE_COUNT - 1))) % PALETTE_COUNT;
  if (w.darkness.length === 0) w.darkness = shuffle([true, false, false], w.rng);
  const dark = w.darkness.pop()!;
  const before = w.rooms[w.rooms.length - 1]!;
  w.rooms.push({ x0: before.x1, x1: Infinity, index: before.index + 1, palette, theme, dark });
  // Garages are smaller than other rooms.
  w.inRoom.clear();
  w.chunksLeft = theme === 'garage' ? 3 + Math.floor(w.rng() * 2) : 4 + Math.floor(w.rng() * 3);
  w.cursor = x + mix(260, 190, indoorDifficulty(w.cursor, w.flatOut));
}
