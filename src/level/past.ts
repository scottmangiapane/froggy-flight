import { shuffle } from '../maths.ts';
import type { Theme } from '../world/space.ts';
import type { World } from '../world/world.ts';
import { type ObstacleName, OBSTACLES } from './patterns.ts';
import { THEMES } from './rooms.ts';

/** What earlier flights met, as each only has a few rooms: without this, some things hardly ever came up. */
export interface Past {
  /** Rooms dealt but not reached, which come next time. */
  readonly rooms: readonly Theme[];
  /** How many flights ago each obstacle was last met. */
  readonly since: Readonly<Partial<Record<ObstacleName, number>>>;
}

export const NO_PAST: Past = { rooms: [], since: {} };

/** Something never met counts as this many flights ago, and nothing counts as more. */
const LONG_AGO = 10;

/** How much more likely something gets with each flight that it's missed. */
const GROWS = 1.5;

export const overdue = (past: Past, name: ObstacleName): number => GROWS ** Math.min(past.since[name] ?? LONG_AGO, LONG_AGO);

/** The rooms to come: whatever was left over, and more if that's too few to choose from. */
export function dealRooms(past: Past, rng: () => number): Theme[] {
  const left = shuffle(past.rooms, rng);
  return new Set(left).size > 2 ? left : [...left, ...shuffle(THEMES, rng)];
}

/** Adds a flight that ended at x. */
export function remember(past: Past, w: World, x: number): Past {
  const since: Partial<Record<ObstacleName, number>> = {};
  for (const name of Object.keys(OBSTACLES) as ObstacleName[]) since[name] = (w.met.get(name) ?? Infinity) < x ? 0 : Math.min((past.since[name] ?? LONG_AGO) + 1, LONG_AGO);
  const unreached = w.rooms.filter((r) => r.x0 > x).map((r) => r.theme);
  return { rooms: [...w.upcoming, ...unreached].filter((t) => THEMES.includes(t)), since };
}

/** Reads what was saved, leaving out anything that isn't in the game any more. */
export function recall(saved: string | null): Past {
  try {
    const { rooms, since } = JSON.parse(saved ?? '') as Past;
    return { rooms: rooms.filter((t) => THEMES.includes(t)), since: { ...since } };
  } catch {
    return NO_PAST;
  }
}
