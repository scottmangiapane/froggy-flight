/**
 * Checks that generated levels can be beaten, by searching for a sequence of
 * presses that survives. Usage: npm run check:levels [runs] [distance]
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { createRun, stepRun, type Run } from '../src/run.ts';
import { extendWorld } from '../src/level.ts';
import { dominoEnd, trimWorld } from '../src/world.ts';

const RUNS = Number(process.argv[2] ?? 60);
const DISTANCE = Number(process.argv[3] ?? 40000);
const DECISION_STEPS = 9; // Changes its mind at most every 0.15 s.
const DT = 1 / 60;
const PADDING = 8; // Bigger than the real plane, to leave room for human error.
/** Candidate flights kept: a quick search first, then a wide one if that gets stuck. */
const QUICK_STATES = 300;
const THOROUGH_STATES = 1500;

/** Nothing further ahead than this has reacted to the plane yet, so it can be shared. */
const REACTS_WITHIN = 800;

/** Copies a run, dropping whatever is already behind the plane. */
function clone(run: Run): Run {
  const { world } = run;
  const { x } = run.plane;
  const copy = <T extends { x: number }>(list: T[], within = REACTS_WITHIN) => {
    const kept: T[] = [];
    for (const o of list) {
      if (o.x > x - 350) kept.push(o.x < x + within ? { ...o } : o);
    }
    return kept;
  };
  return {
    ...run,
    plane: { ...run.plane },
    world: {
      ...world,
      solids: world.solids.filter((s) => s.x + s.w > x - 60),
      bugs: copy(world.bugs),
      cats: copy(world.cats),
      // A light switch can scare off birds anywhere in the room.
      birds: copy(world.birds, Infinity),
      people: copy(world.people),
      cords: copy(world.cords),
      dishwashers: copy(world.dishwashers),
      // Long enough to outlast the usual cut-off.
      dominoes: world.dominoes.filter((o) => dominoEnd(o) > x - 60).map((o) => (o.x < x + REACTS_WITHIN ? { ...o } : o)),
      performers: copy(world.performers, Infinity),
      gadgets: world.gadgets.filter((g) => g.x > x - 450).map((g) => (g.x < x + REACTS_WITHIN ? { ...g } : g)),
    },
  };
}

/** Returns how far the search got. */
function solve(seed: number, maxStates: number): number {
  const level = createRun(seed).world;
  extendWorld(level, DISTANCE + 5000);
  /** Only nearby things, so stepping and copying stay fast. */
  const between = (from: number, to: number) => {
    const inside = <T extends { x: number }>(list: T[]) => list.filter((o) => o.x >= from && o.x < to);
    return {
      solids: inside(level.solids),
      vents: inside(level.vents),
      fans: inside(level.fans),
      beds: inside(level.beds),
      vacuums: inside(level.vacuums),
      bugs: inside(level.bugs),
      cats: inside(level.cats),
      birds: inside(level.birds),
      swings: inside(level.swings),
      toasters: inside(level.toasters),
      stoves: inside(level.stoves),
      people: inside(level.people),
      performers: inside(level.performers),
      dishwashers: inside(level.dishwashers),
      dominoes: inside(level.dominoes),
      gadgets: inside(level.gadgets),
      showers: inside(level.showers),
      storms: inside(level.storms),
    };
  };

  const start = createRun(seed);
  start.world = { ...level, ...between(-Infinity, 1500) };
  let states = [start];
  let loadedTo = 1500;
  let furthest = 0;
  while (states.length > 0) {
    const lead = Math.max(...states.map((s) => s.plane.x));
    furthest = Math.max(furthest, lead);
    if (lead > DISTANCE) return DISTANCE;
    if (lead > loadedTo - 700) {
      const next = loadedTo + 1500;
      for (const s of states) {
        const added = between(loadedTo, next);
        const w = s.world;
        trimWorld(w, s.plane.x - 200);
        w.solids = w.solids.concat(added.solids);
        w.vents = w.vents.concat(added.vents);
        w.fans = w.fans.concat(added.fans);
        w.beds = w.beds.concat(added.beds);
        w.vacuums = w.vacuums.concat(added.vacuums);
        w.bugs = w.bugs.concat(added.bugs.map((b) => ({ ...b })));
        w.cats = w.cats.concat(added.cats.map((c) => ({ ...c })));
        w.birds = w.birds.concat(added.birds.map((b) => ({ ...b })));
        w.swings = w.swings.concat(added.swings);
        w.toasters = w.toasters.concat(added.toasters);
        w.stoves = w.stoves.concat(added.stoves);
        w.showers = w.showers.concat(added.showers);
        w.dishwashers = w.dishwashers.concat(added.dishwashers.map((p) => ({ ...p })));
        w.dominoes = w.dominoes.concat(added.dominoes.map((o) => ({ ...o })));
        w.gadgets = w.gadgets.concat(added.gadgets.map((g) => ({ ...g })));
        w.performers = w.performers.concat(added.performers.map((a) => ({ ...a })));
        w.storms = w.storms.concat(added.storms);
        w.people = w.people.concat(added.people.map((p) => ({ ...p })));
      }
      loadedTo = next;
    }

    const unique = new Map<string, Run>();
    for (const state of states) {
      for (const hold of [true, false]) {
        const s = clone(state);
        for (let i = 0; i < DECISION_STEPS && !s.crashed; i++) stepRun(s, hold, DT, PADDING);
        const p = s.plane;
        // Nobody gets further by sitting on a lily pad.
        if (s.crashed || p.resting > 2) continue;
        const key = [p.x / 60, p.y / 20, p.angle / 0.25, p.speed / 40, p.wet / 0.4, p.resting / 0.2].map(Math.round).join() + (p.resting < 0 ? '' : p.cue);
        unique.set(key, s);
      }
    }
    states = [...unique.values()];
    if (states.length > maxStates) {
      // Keep an even spread rather than one kind of flight.
      states.sort((a, b) => a.plane.y - b.plane.y);
      const stride = states.length / maxStates;
      states = Array.from({ length: maxStates }, (_, i) => states[Math.floor(i * stride)]!);
    }
  }
  return furthest;
}

if (isMainThread) {
  // Runs are independent, so share them between threads, leaving two cores free.
  const threads = Math.min(RUNS, Math.max(1, availableParallelism() - 2));
  const results = new Map<number, number>();
  let nextSeed = 1;
  await Promise.all(
    Array.from({ length: threads }, () => {
      const worker = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) });
      return new Promise<void>((resolve, reject) => {
        const assign = () => {
          if (nextSeed <= RUNS) worker.postMessage(nextSeed++);
          else void worker.terminate().then(() => resolve());
        };
        worker.on('error', reject);
        worker.on('message', ([seed, reached]: [number, number]) => {
          results.set(seed, reached);
          assign();
        });
        assign();
      });
    }),
  );
  const stuck = [...results].filter(([, reached]) => reached < DISTANCE).sort(([a], [b]) => a - b);
  for (const [seed, reached] of stuck) console.log(`seed ${seed}: stuck at ${Math.round(reached)}`);
  console.log(`${results.size - stuck.length} of ${RUNS} runs beatable to ${DISTANCE}`);
  process.exitCode = stuck.length > 0 ? 1 : 0;
} else {
  parentPort!.on('message', (seed: number) => {
    let reached = solve(seed, QUICK_STATES);
    if (reached < DISTANCE) reached = solve(seed, THOROUGH_STATES);
    parentPort!.postMessage([seed, reached]);
  });
}
