import { createRun } from '../src/flight/run.ts';
import { extendWorld } from '../src/level/level.ts';
import { NO_PAST, type Past, remember } from '../src/level/past.ts';

/** How many earlier flights are made up, and how long the longest are: most are much shorter. */
const FLIGHTS = 8;
const LONGEST = 26000;

/** Made-up earlier flights, as real levels depend on what's been met before. The same every time for each seed. */
export function earlier(seed: number, flatOut = false): Past {
  let past = NO_PAST;
  for (let i = 1; i <= FLIGHTS; i++) {
    const { world } = createRun(seed * 7919 + i, false, flatOut, past);
    const x = 1500 + LONGEST * world.rng() * world.rng();
    extendWorld(world, x + 3000);
    past = remember(past, world, x);
  }
  return past;
}
