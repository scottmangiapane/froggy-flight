/**
 * Looks for anything that people couldn't get past, however well they know the game. check-levels knows what's coming, but
 * this pilot can't see past the edge of a phone, takes a moment to react, and has to guess whatever hasn't been decided yet.
 * It makes no silly mistakes, so each crash is replayed to find out why.
 * It also lists how much room for error each obstacle leaves, to find any that are too easy.
 * Usage: npm run check:fair [seconds] [normal|max] [only these obstacles, with commas, 'even' for as many of each, or 'all'] [slips]
 * With slips, like 0.06, it flies like a real person instead: see SLIPS.
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { createRun, type Run, stepRun } from '../src/flight/run.ts';
import { extendWorld } from '../src/level/level.ts';
import type { kitFor } from '../src/level/obstacles/kit.ts';
import { type ObstacleName, OBSTACLES, PATTERNS } from '../src/level/patterns.ts';
import { THEMES } from '../src/level/rooms.ts';
import { pancakePose } from '../src/world/gadgets/busy.ts';
import { beat, type Gadget } from '../src/world/gadgets/gadget.ts';
import { TYRE, tyrePose } from '../src/world/gadgets/garage.ts';
import { shapesOf } from '../src/world/gadgets/index.ts';
import { settled } from '../src/world/gadgets/strays.ts';
import { type Toaster, toasterHeat, toastPoses } from '../src/world/machines.ts';
import { ballPose, type Performer } from '../src/world/performers.ts';
import { FLOOR, type Theme, turnOf } from '../src/world/space.ts';
import type { ListName } from '../src/world/world.ts';
import { earlier } from './earlier.ts';

const SECONDS = Number(process.argv[2] ?? 60);
const MAX = process.argv[3] === 'max';
const EVEN = process.argv[4] === 'even';
const ONLY = EVEN || !process.argv[4] || process.argv[4] === 'all' ? undefined : process.argv[4].split(',') as ObstacleName[] | undefined;

/**
 * How often it loses track for a moment, each time it could act. It also stays about two thirds of the way up when it can, as people do.
 * 0 is for finding what's unfair, and more for how hard it is. See CLAUDE.md for what matches real flights.
 */
const SLIPS = Number(process.argv[5] ?? 0);
/** How long for, in decisions. */
const LAPSE = 3;
/** Staying above this is how people get past most things: about two thirds of the way up, and over the top of anything hard. */
const CAMP = 375;

/** Any more energy than this is wasted. */
const ENOUGH = 600;

const DT = 1 / 60;
/** It changes its mind at most this often: 0.13 seconds. */
const STEPS = 8;
/** How many of those go by before it can act on what it sees: 0.27 seconds. */
const DELAY = 2;
/** How far ahead of the plane a phone shows. */
const VIEW = 880;
/** How far it thinks ahead: 3.6 seconds, or as far as it can see. At 2.4, it crashed into things it could see but hadn't planned for. */
const THINKS = 27;
/** How far each flight goes. At max, they start so far along that it can't get any harder. */
const DISTANCE = 14000;
const START = MAX ? 1_000_000 : 0;
/** How far back each crash is replayed from, in decisions: about 3 seconds. */
const REWIND = 22;
/** And then from twice as far, if nothing helped. */
const FURTHER = 45;
const REPLAYS = 6;

/** Who's flying. */
interface Pilot {
  delay: number;
  view: number;
}
const PERSON: Pilot = { delay: DELAY, view: VIEW };
const QUICK: Pilot = { delay: 0, view: VIEW };
const FARSIGHTED: Pilot = { delay: DELAY, view: VIEW * 2 };

/** Everything that matters to the plane, and which of it changes as it goes. */
const STILL = ['solids', 'vents', 'fans', 'vacuums', 'swings', 'toasters', 'stoves', 'showers', 'storms'] as const satisfies readonly ListName[];
const CHANGES = ['beds', 'bugs', 'cats', 'birds', 'people', 'performers', 'dishwashers', 'dominoes', 'gadgets', 'cords'] as const satisfies readonly ListName[];

type Thing = { x: number; w?: number };

/** Chance, separate from the levels' own, so the same seed always gives the same report. */
function dice(seed: number): () => number {
  let a = (seed * 48271 + 11) % 2147483647;
  return () => (a = (a * 48271) % 2147483647) / 2147483647;
}

/** How many of something's rolls have shown by now: [from, to). The rest are anyone's guess. */
function shown(name: ListName, o: Thing, time: number): [number, number] {
  if (name === 'toasters') {
    const t = o as Toaster;
    const turn = turnOf(t, time);
    return toasterHeat(t, time) > 0.25 || toastPoses(t, time).length > 0 ? [turn, turn + 2] : [0, 0];
  }
  if (name === 'performers') {
    const a = o as Performer;
    const turn = turnOf(a, time);
    const { f, windup } = ballPose(a, time);
    return a.kind !== 'tosser' || f > 0 || windup > 0.35 ? [turn, turn + 2] : [0, 0];
  }
  const g = o as Gadget;
  if (g.kind === 'rocket' || g.kind === 'crazyball') return [0, settled(g)];
  const turn = turnOf(g, time);
  if (g.kind === 'chef') {
    const { f, flick } = pancakePose(g, time);
    return f > 0 || flick > 0.5 ? [turn, turn + 2] : [0, 0];
  }
  if (g.kind === 'tyre') return [turn, turn + 2 * Math.min(TYRE.hops, tyrePose(g, time).hop)];
  // The cannon has finished tipping by then.
  return beat(g, time) * g.period > 0.3 ? [turn, turn + 2] : [0, 0];
}

/** Which of them vary enough to need guessing. */
const varies = (name: ListName, o: Thing): boolean =>
  name === 'toasters' || (name === 'performers' && (o as Performer).kind === 'tosser')
  || (name === 'gadgets' && ['rocket', 'crazyball', 'chef', 'cannon', 'tyre'].includes((o as Gadget).kind));

/** Where something starts to show. */
const leftOf = (name: ListName, o: Thing, time: number): number =>
  name === 'gadgets' ? Math.min(...shapesOf(o as Gadget, time).map(([x0, , x1, , r]) => Math.min(x0, x1) - r), o.x) : o.x;

/** What can be seen from the plane, with a guess at whatever hasn't been decided. */
function look(run: Run, view: number, random: () => number): { run: Run; guessed: boolean } {
  const { world, plane } = run;
  const seen = { ...world };
  let guessed = false;
  for (const name of [...STILL, ...CHANGES]) {
    (seen[name] as Thing[]) = (world[name] as Thing[]).filter((o) => {
      if (o.x + (o.w ?? 0) < plane.x - 500) return false;
      // Anything this far off can't be in view, whatever it throws.
      return o.x < plane.x + view || (name === 'gadgets' && o.x < plane.x + view + 700 && leftOf(name, o, world.time) < plane.x + view);
    }).map((o) => {
      if (!varies(name, o)) return o;
      const { rolls } = o as { rolls?: readonly number[] };
      if (!rolls) return o;
      guessed = true;
      const [from, to] = shown(name, o, world.time);
      return { ...o, rolls: rolls.map((roll, i) => (i >= from && i < to ? roll : random())) };
    });
  }
  return { run: fork({ ...run, world: seen }), guessed };
}

/** A copy that can be flown on without changing the original. */
function fork(run: Run): Run {
  const world = { ...run.world };
  for (const name of CHANGES) (world[name] as Thing[]) = (run.world[name] as Thing[]).map((o) => ({ ...o }));
  return { ...run, plane: { ...run.plane }, world };
}

function fly(run: Run, hold: boolean, padding: number): void {
  for (let i = 0; i < STEPS && !run.crashed; i++) stepRun(run, hold, DT, padding);
}

/** What comes of each choice: how long it can last, and how good a place that leads to. */
type Outlook = { lasts: number; value: number };

/**
 * How high it could climb from here, as speed turns into height and back. This is what riding a vent well is for.
 * It once counted height and speed apart, and wasted so much lift that obstacles looked as if they needed more vents.
 */
const energy = ({ plane }: Run) => FLOOR - plane.y + plane.speed ** 2 / 600;

/** Plenty of energy, somewhere with room to go either way. */
const comfort = (run: Run) => Math.min(energy(run), ENOUGH) * 1.5 - Math.abs(run.plane.y - 345) * 0.5 - run.plane.wet * 60;

/** Presses worth trying first: hold or not, then the other, then level. */
const PLANS = [true, false].flatMap((first) =>
  ([[1, 1], [2, 2], [3, 3], [1, 4], [2, 6], [3, 6], [4, 8], [5, 7], [6, 12], [9, 13], [THINKS, THINKS]] as const).map(([a, b]) => ({ first, a, b })));

/** Share of the plans that came through, the last time they were tried. */
let room = 0;

function consider(from: Run, edge: number, padding: number, wide: boolean): [Outlook, Outlook] {
  const best: [Outlook, Outlook] = [{ lasts: 0, value: -1e9 }, { lasts: 0, value: -1e9 }];
  const note = (first: boolean, lasts: number, value: number) => {
    const o = best[first ? 0 : 1];
    if (lasts > o.lasts || (lasts === o.lasts && value > o.value)) Object.assign(o, { lasts, value });
  };
  if (!wide) {
    const ways = [0, 0];
    for (const { first, a, b } of PLANS) {
      const s = fork(from);
      let n = 0;
      for (; n < THINKS && !s.crashed && s.plane.x < edge; n++) fly(s, n < a ? first : n < b ? !first : n % 2 === 0, padding);
      if (!s.crashed) ways[first ? 0 : 1]!++;
      note(first, s.crashed ? n : THINKS, s.crashed ? -1e9 : comfort(s));
    }
    room = (ways[0]! + ways[1]!) / PLANS.length;
    // More ways out is safer.
    best[0].value += ways[0]! * 12;
    best[1].value += ways[1]! * 12;
    return best;
  }
  // Every way of flying, leaving out any that are much the same.
  let states = [true, false].map((first) => ({ first, run: from }));
  for (let n = 0; n < THINKS && states.length > 0; n++) {
    const next = new Map<string, { first: boolean; run: Run }>();
    for (const state of states) {
      for (const hold of n === 0 ? [state.first] : [true, false]) {
        const s = fork(state.run);
        fly(s, hold, padding);
        if (s.crashed) continue;
        const p = s.plane;
        if (p.x >= edge) note(state.first, THINKS, comfort(s));
        else next.set([state.first, ...[p.x / 50, p.y / 16, p.angle / 0.25, p.speed / 40].map(Math.round)].join(), { first: state.first, run: s });
      }
    }
    states = [...next.values()].sort((p, q) => p.run.plane.y - q.run.plane.y);
    if (states.length > 90) states = Array.from({ length: 90 }, (_, i) => states[Math.floor((i * states.length) / 90)]!);
    for (const { first, run } of states) note(first, n + 1, comfort(run));
  }
  return best;
}

/** Whether there's any way at all to get from here to there, knowing everything. */
function possible(from: Run, to: number): boolean {
  let states = [from];
  for (let n = 0; n < FURTHER * 2 && states.length > 0; n++) {
    const next = new Map<string, Run>();
    for (const state of states) {
      for (const hold of [true, false]) {
        const s = fork(state);
        fly(s, hold, 1);
        if (s.crashed) continue;
        const p = s.plane;
        if (p.x >= to) return true;
        next.set([p.x / 50, p.y / 12, p.angle / 0.2, p.speed / 30].map(Math.round).join(), s);
      }
    }
    states = [...next.values()].sort((p, q) => p.plane.y - q.plane.y);
    if (states.length > 500) states = Array.from({ length: 500 }, (_, i) => states[Math.floor((i * states.length) / 500)]!);
  }
  return false;
}

/** What to do next, given what's already been decided but not done yet. */
function decide(run: Run, pilot: Pilot, waiting: boolean[], random: () => number): boolean {
  const worlds = [look(run, pilot.view, random)];
  // If there's any guessing to do, it has to suit more than one guess.
  if (worlds[0]!.guessed) worlds.push(look(run, pilot.view, random), look(run, pilot.view, random));
  const edge = run.plane.x + pilot.view - 30;
  let choice = false;
  room = 0;
  for (const [padding, wide] of SLIPS > 0 ? [[8, false], [2, false]] as const : [[8, false], [6, true], [2, true]] as const) {
    const worst: [Outlook, Outlook] = [{ lasts: THINKS, value: 0 }, { lasts: THINKS, value: 0 }];
    for (const world of worlds) {
      const from = fork(world.run);
      for (const hold of waiting) fly(from, hold, 0);
      if (from.crashed) continue;
      consider(from, edge, padding, wide).forEach((o, i) => {
        worst[i]!.lasts = Math.min(worst[i]!.lasts, o.lasts);
        worst[i]!.value += o.value;
      });
    }
    const [press, release] = worst;
    choice = press.lasts === release.lasts ? press.value > release.value : press.lasts > release.lasts;
    if (Math.max(press.lasts, release.lasts) >= THINKS) break;
  }
  return choice;
}

interface Flight {
  run: Run;
  waiting: boolean[];
  /** Decisions left until it's paying attention again. */
  lapse?: number;
}

/** Flies on for one decision. */
function advance(flight: Flight, pilot: Pilot, random: () => number): void {
  while (flight.waiting.length > pilot.delay) flight.waiting.shift();
  while (flight.waiting.length < pilot.delay) flight.waiting.push(false);
  if (!flight.lapse && SLIPS > 0 && random() < SLIPS) flight.lapse = 1 + Math.floor(random() * LAPSE);
  if (flight.lapse) {
    // Carries on with whatever it was doing.
    flight.lapse--;
    flight.waiting.push(flight.waiting.at(-1) ?? false);
  } else flight.waiting.push(decide(flight.run, pilot, flight.waiting, random));
  fly(flight.run, flight.waiting.shift()!, 0);
}

interface Crash {
  obstacle: string;
  /** What came just before it. */
  after: string;
  /** How high the plane was 1.5 seconds before. */
  came: number;
  seed: number;
  x: number;
  y: number;
  /** Share of replays that crash: as a person, with instant reactions, and seeing twice as far. */
  person: number;
  quick: number;
  farsighted: number;
  /** The same as a person, but from further back. */
  earlier: number;
  /** Whether it could be done at all, from where the replays start, and from further back. */
  near: boolean;
  far: boolean;
}

interface Report {
  met: Record<string, number>;
  crashes: Crash[];
  distance: number;
  /** For each obstacle, how many decisions were made there, and the room for error they had between them. */
  room: Record<string, [number, number]>;
  /** For each, how many were met, and how many could be passed without coming down from where people like to stay. */
  camped: Record<string, [number, number]>;
}

/** Flies one level. */
function test(seed: number): Report {
  // Before anything's noted, as these aren't flown.
  const before = earlier(seed);
  const spans: { name: string; from: number; to: number }[] = [];
  for (const name of Object.keys(OBSTACLES) as ObstacleName[]) {
    OBSTACLES[name].build = (kit) => {
      const from = kit.w.cursor;
      BUILDS[name](kit);
      spans.push({ name, from, to: kit.w.cursor });
    };
  }
  const run = createRun(seed, false, false, before);
  if (MAX) {
    // Starts again a very long way along.
    for (const name of [...STILL, ...CHANGES]) run.world[name].length = 0;
    spans.length = 0;
    Object.assign(run.world, { cursor: START + 500, lastEnd: START });
    run.world.rooms.splice(0, run.world.rooms.length - 1);
    run.plane.x = START;
  }
  extendWorld(run.world, START + DISTANCE + 3000);
  const random = dice(seed);
  const flight: Flight = { run, waiting: [] };
  const past: Flight[] = [];
  const report: Report = { met: {}, crashes: [], distance: DISTANCE, room: {}, camped: {} };
  /** What it's going past, whether it came down for it, and whether it's seen all of it. */
  let passing: { span?: object; name: string; down: boolean; whole: boolean } = { name: '', down: false, whole: false };
  let skipped = 0;
  let restarted = true;
  while (run.plane.x < START + DISTANCE) {
    if (SLIPS === 0) past.push({ run: fork(flight.run), waiting: [...flight.waiting] });
    if (past.length > FURTHER) past.shift();
    advance(flight, PERSON, random);
    const here = spans.find((s) => flight.run.plane.x >= s.from && flight.run.plane.x < s.to)?.name ?? 'door or garden';
    const now = spans.find((s) => flight.run.plane.x >= s.from && flight.run.plane.x < s.to);
    if (now !== passing.span) {
      if (passing.span && passing.whole) {
        const camped = (report.camped[passing.name] ??= [0, 0]);
        camped[0]++;
        if (!passing.down) camped[1]++;
      }
      passing = { span: now, name: now?.name ?? '', down: false, whole: !restarted };
    }
    restarted = false;
    if (flight.run.plane.y > CAMP) passing.down = true;
    const spare = (report.room[here] ??= [0, 0]);
    spare[0]++;
    spare[1] += room;
    if (!flight.run.crashed) continue;
    const { x, y } = flight.run.plane;
    const replay = (pilot: Pilot, times: number, back = REWIND) => {
      const start = past[Math.max(0, past.length - back)]!;
      let crashes = 0;
      for (let i = 0; i < times; i++) {
        const again: Flight = { run: fork(start.run), waiting: [...start.waiting] };
        for (let n = 0; n < back * 2 && !again.run.crashed && again.run.plane.x < x + 150; n++) advance(again, pilot, random);
        crashes += again.run.crashed ? 1 : 0;
      }
      return crashes / times;
    };
    const span = spans.find((s) => x >= s.from && x < s.to);
    if (SLIPS > 0) {
      report.crashes.push({ obstacle: span?.name ?? 'door or garden', after: '', came: 0, seed, x: Math.round(x - START), y: Math.round(y), person: 0, quick: 0, farsighted: 0, earlier: 0, near: true, far: true });
    } else if (past.length >= REWIND) {
      const [person, quick, farsighted] = [replay(PERSON, REPLAYS), replay(QUICK, 3), replay(FARSIGHTED, 3)];
      const stuck = Math.min(person, quick, farsighted) >= 0.5;
      report.crashes.push({
        obstacle: span?.name ?? 'door or garden', after: span ? spans[spans.indexOf(span) - 1]?.name ?? '' : '',
        came: Math.round(past[past.length - 11]!.run.plane.y), seed, x: Math.round(x - START), y: Math.round(y),
        person, quick, farsighted, earlier: stuck ? replay(PERSON, REPLAYS, FURTHER) : 0,
        near: !stuck || possible(past[past.length - REWIND]!.run, x + 150), far: !stuck || possible(past[0]!.run, x + 150),
      });
    }
    // Carries on from the next vent, as if nothing had happened.
    const vent = run.world.vents.find((v) => v.x > x + 250);
    Object.assign(flight.run.plane, { x: vent ? vent.x : x + 500, y: 330, angle: 0, speed: 330, lift: 0, push: 0, spring: 0, wet: 0, stalled: false, rattled: 0 });
    // What's skipped doesn't count as flown, nor as passed.
    skipped += flight.run.plane.x - x;
    passing = { name: '', down: false, whole: false };
    restarted = true;
    flight.run.crashed = false;
    flight.waiting = [];
    past.length = 0;
  }
  report.distance = Math.round(run.plane.x - START - skipped);
  for (const s of spans) {
    if (s.to >= START + DISTANCE) continue;
    report.met[s.name] = (report.met[s.name] ?? 0) + 1;
  }
  return report;
}

const BUILDS = Object.fromEntries(Object.entries(OBSTACLES).map(([name, o]) => [name, o.build])) as Record<ObstacleName, (kit: ReturnType<typeof kitFor>) => void>;

if (ONLY) {
  // Only makes a difference to rooms that can have them, but those get little else.
  const rooms = THEMES.filter((t) => t !== 'outside' && ONLY.some((name) => name in PATTERNS[t]));
  (THEMES as Theme[]).splice(0, Infinity, ...rooms, ...rooms.length < 2 ? ['living' as const] : []);
  for (const room of Object.values(PATTERNS)) for (const [name, p] of Object.entries(room)) if (ONLY.includes(name as ObstacleName)) p.weight = 200;
}

if (EVEN) {
  (THEMES as Theme[]).splice(0, Infinity, ...new Set(THEMES));
  for (const room of Object.values(PATTERNS)) for (const p of Object.values(room)) p.weight = 1;
}

if (isMainThread) {
  const until = Date.now() + SECONDS * 1000;
  const total: Report = { met: {}, crashes: [], distance: 0, room: {}, camped: {} };
  let seed = 1;
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => {
    const worker = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2) });
    return new Promise<void>((resolve, reject) => {
      const assign = () => {
        if (Date.now() < until) worker.postMessage(seed++);
        else void worker.terminate().then(() => resolve());
      };
      worker.on('error', reject);
      worker.on('message', (r: Report) => {
        for (const [name, n] of Object.entries(r.met)) total.met[name] = (total.met[name] ?? 0) + n;
        total.crashes.push(...r.crashes);
        total.distance += r.distance;
        for (const key of ['room', 'camped'] as const) for (const [name, [n, sum]] of Object.entries(r[key])) {
          const to = (total[key][name] ??= [0, 0]);
          to[0] += n;
          to[1] += sum;
        }
        assign();
      });
      assign();
    });
  }));
  const unfair = total.crashes.filter((c) => c.person >= 0.5).length;
  const percent = (n: number) => `${Math.round(n * 100)}%`;
  console.log(`${total.crashes.length} crashes in ${total.distance} at ${MAX ? 'max' : 'normal'} difficulty: ${unfair} unfair, or one every ${unfair ? Math.round(total.distance / unfair) : 'never'}`);
  if (SLIPS > 0) {
    const ranked = (of: [string, number, number][]) => of.sort((a, b) => b[1] - a[1]).map(([name, share, n]) => `${name} ${percent(share)} (${n})`).join(', ');
    const count = (name: string) => total.crashes.filter((c) => c.obstacle === name).length;
    const [all, stayed] = Object.values(total.camped).reduce(([a, b], [n, k]) => [a + n, b + k], [0, 0]);
    console.log(`Like a person: a crash every ${Math.round(total.distance / total.crashes.length)}. ${percent(stayed / all)} of obstacles passed by staying high`);
    console.log(`Early to late: ${[0, 1, 2, 3].map((i) => total.crashes.filter((c) => Math.floor((c.x / DISTANCE) * 4) === i).length).join(', ')} crashes`);
    console.log(`Crashes: ${ranked(Object.entries(total.met).map(([name, n]) => [name, count(name) / n, n]))}`);
    console.log(`Passed by staying high: ${ranked(Object.entries(total.camped).map(([name, [n, k]]) => [name, k / n, n]))}`);
    process.exit();
  }
  const names = [...new Set(total.crashes.map((c) => c.obstacle))];
  const rows = names.map((name) => {
    const crashes = total.crashes.filter((c) => c.obstacle === name);
    const again = crashes.filter((c) => c.person >= 0.5);
    return {
      obstacle: name, met: total.met[name] ?? 0, crashes: crashes.length,
      // These go wrong at least half the time, so it wasn't just a bad guess.
      unfair: again.length,
      'too sudden': again.filter((c) => c.quick < 0.5).length,
      'seen too late': again.filter((c) => c.quick >= 0.5 && c.farsighted < 0.5).length,
      // Only a choice from before it was in view could save it, or nothing could.
      'wrong long before': again.filter((c) => c.quick >= 0.5 && c.farsighted >= 0.5 && c.earlier < 0.5).length,
      'no way out': again.filter((c) => c.earlier >= 0.5).length,
    };
  }).sort((a, b) => b.unfair - a.unfair || b.crashes - a.crashes);
  console.table(rows);
  for (const c of total.crashes.filter((c) => c.person >= 0.5).sort((a, b) => a.obstacle.localeCompare(b.obstacle)).slice(0, 40)) {
    console.log(`${c.obstacle} after ${c.after}, from height ${c.came}: seed ${c.seed} at ${c.x}, height ${c.y}. Crashes ${percent(c.person)}, instant ${percent(c.quick)}, seeing further ${percent(c.farsighted)}, from further back ${percent(c.earlier)}. Possible: ${c.near}, ${c.far}`);
  }
  const spare = Object.entries(total.room).map(([name, [n, sum]]) => ({ name, share: sum / n })).sort((a, b) => b.share - a.share);
  console.log(`Room for error, easiest first: ${spare.map(({ name, share }) => `${name} ${percent(share)} (${total.met[name] ?? '-'})`).join(', ')}`);
} else {
  parentPort!.on('message', (seed: number) => parentPort!.postMessage(test(seed)));
}
